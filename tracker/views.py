from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login as auth_login, logout as auth_logout, update_session_auth_hash
from django.contrib.auth.models import User, update_last_login
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.db.models import Sum
from django.contrib.auth.models import User, update_last_login



from rest_framework import viewsets, status
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Income, Expense, Savings, Profile
from .serializers import (
    IncomeSerializer,
    ExpenseSerializer,
    SavingsSerializer,
    UserSerializer,
)

# ==========================================
# 1. HTML TEMPLATE VIEWS (Django Views)
# ==========================================
def get_financial_summary(user):
    total_income = float(Income.objects.filter(user=user).aggregate(Sum('amount'))['amount__sum'] or 0)
    total_expenses = float(Expense.objects.filter(user=user).aggregate(Sum('amount'))['amount__sum'] or 0)
    rule, _ = Savings.objects.get_or_create(user=user)

    if rule.rule_type in ['80/20', '70/20', '60/30/20']:
        target_savings = total_income * 0.20
    else:
        target_savings = float(rule.monthly_target_amount)

    actual_saved = float(rule.amount_saved)
    available_balance = total_income - total_expenses - actual_saved
    saved_below_target = actual_saved < target_savings

    if total_income == 0:
        motivation_message = "Log your first income entry so Citracker can calculate your savings target!"
    elif saved_below_target:
        diff = target_savings - actual_saved
        motivation_message = f"Heads up! This month you saved KES {diff:,.2f} lower than your {rule.rule_type} target. Try trimming small daily wants to catch up!"
    else:
        motivation_message = f"Awesome discipline! You met your {rule.rule_type} savings target of KES {target_savings:,.2f}!"

    progress_percent = min((actual_saved / target_savings * 100), 100) if target_savings > 0 else 0

    return {
        'total_income': total_income,
        'total_expenses': total_expenses,
        'target_savings': target_savings,
        'actual_saved': actual_saved,
        'available_balance': available_balance,
        'savings_rule': rule.rule_type,
        'saved_below_target': saved_below_target,
        'motivation_message': motivation_message,
        'progress_percent': progress_percent,
        'rule': rule,
    }

def index(request):
    if request.user.is_authenticated:
        return redirect('home')
    return render(request, 'index.html')

def register(request):
    if request.method == 'POST':
        name = request.POST.get('name', '')
        username = request.POST['username']
        email = request.POST['email']
        password = request.POST['password']
        if password != request.POST['confirm_password']:
            messages.error(request, 'Passwords do not match.')
        elif User.objects.filter(username=username).exists():
            messages.error(request, 'Username is already taken.')
        else:
            user = User.objects.create_user(username=username, email=email, password=password)
            Profile.objects.create(user=user, name=name)
            auth_login(request, user)
            messages.success(request, 'Welcome to Citracker!')
            return redirect('home')
    return render(request, 'register.html')

def login(request):
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        user = authenticate(request, username=username, password=password)
        if user is not None:
            auth_login(request, user)
            return redirect('home')
        messages.error(request, 'Invalid username or password.')
    return render(request, 'login.html')

def logout(request):
    auth_logout(request)
    return redirect('index')

@login_required(login_url='login')
def home(request):
    context = get_financial_summary(request.user)
    context['recent_incomes'] = Income.objects.filter(user=request.user).order_by('-date_received', '-id')[:5]
    context['recent_expenses'] = Expense.objects.filter(user=request.user).order_by('-date_spent', '-id')[:5]

    if request.user.is_staff:
        users_data = []
        for u in User.objects.all().order_by('-last_login', '-date_joined'):
            profile, _ = Profile.objects.get_or_create(user=u)
            rule, _ = Savings.objects.get_or_create(user=u)
            inc_total = Income.objects.filter(user=u).aggregate(Sum('amount'))['amount__sum'] or 0
            exp_total = Expense.objects.filter(user=u).aggregate(Sum('amount'))['amount__sum'] or 0
            users_data.append({
                'user': u,
                'profile': profile,
                'rule': rule,
                'total_income': inc_total,
                'total_expenses': exp_total,
            })
        context['users_data'] = users_data
    return render(request, 'home.html', context)

@login_required(login_url='login')
def income(request):
    incomes = Income.objects.filter(user=request.user).order_by('-date_received', '-id')
    return render(request, 'income.html', {'incomes': incomes})

@login_required(login_url='login')
def add_income(request):
    if request.method == 'POST':
        Income.objects.create(
            user=request.user,
            occupation=request.POST['occupation'],
            source=request.POST['source'],
            payment_mode=request.POST.get('payment_mode', 'M-Pesa'),
            amount=request.POST['amount']
        )
        messages.success(request, 'Income saved to your dashboard!')
        return redirect('income')
    return render(request, 'add_income.html')

@login_required(login_url='login')
def edit_income(request, pk):
    income_obj = get_object_or_404(Income, pk=pk, user=request.user)
    if request.method == 'POST':
        income_obj.occupation = request.POST['occupation']
        income_obj.source = request.POST['source']
        income_obj.payment_mode = request.POST.get('payment_mode', income_obj.payment_mode)
        income_obj.amount = request.POST['amount']
        income_obj.save()
        messages.success(request, 'Income record updated!')
        return redirect('income')
    return render(request, 'edit_income.html', {'income': income_obj})

@login_required(login_url='login')
def delete_income(request, pk):
    income_obj = get_object_or_404(Income, pk=pk, user=request.user)
    if request.method == 'POST':
        income_obj.delete()
        messages.warning(request, 'Income record deleted.')
    return redirect('income')

@login_required(login_url='login')
def expense_list(request):
    expenses = Expense.objects.filter(user=request.user).order_by('-date_spent', '-id')
    return render(request, 'expenses.html', {'expenses': expenses})

@login_required(login_url='login')
def add_expense(request):
    if request.method == 'POST':
        Expense.objects.create(
            user=request.user,
            expense_type=request.POST['expense_type'],
            description=request.POST['description'],
            payment_mode=request.POST.get('payment_mode', 'M-Pesa'),
            amount=request.POST['amount']
        )
        messages.success(request, 'Expense recorded!')
        return redirect('expense_list')
    return render(request, 'add_expense.html')

@login_required(login_url='login')
def edit_expense(request, pk):
    expense = get_object_or_404(Expense, pk=pk, user=request.user)
    if request.method == 'POST':
        expense.expense_type = request.POST['expense_type']
        expense.description = request.POST['description']
        expense.payment_mode = request.POST.get('payment_mode', expense.payment_mode)
        expense.amount = request.POST['amount']
        expense.save()
        messages.success(request, 'Expense updated!')
        return redirect('expense_list')
    return render(request, 'edit_expense.html', {'expense': expense})

@login_required(login_url='login')
def delete_expense(request, pk):
    expense = get_object_or_404(Expense, pk=pk, user=request.user)
    if request.method == 'POST':
        expense.delete()
        messages.warning(request, 'Expense deleted.')
    return redirect('expense_list')

@login_required(login_url='login')
def savings_view(request):
    rule, _ = Savings.objects.get_or_create(user=request.user)
    if request.method == 'POST':
        rule.rule_type = request.POST['rule_type']
        rule.monthly_target_amount = request.POST.get('monthly_target_amount') or 0
        rule.amount_saved = request.POST.get('amount_saved') or 0
        rule.save()
        messages.success(request, 'Savings settings updated!')
        return redirect('savings')
    context = get_financial_summary(request.user)
    return render(request, 'savings.html', context)

@login_required(login_url='login')
def profile_view(request):
    profile, _ = Profile.objects.get_or_create(user=request.user)
    if request.method == 'POST':
        request.user.username = request.POST['username']
        request.user.email = request.POST['email']
        profile.name = request.POST.get('name', profile.name)
        profile.save()
        new_pw = request.POST.get('new_password')
        if new_pw:
            request.user.set_password(new_pw)
            update_session_auth_hash(request, request.user)
        request.user.save()
        messages.success(request, 'Profile updated!')
        return redirect('profile')

    rule, _ = Savings.objects.get_or_create(user=request.user)
    return render(request, 'profile.html', {
        'profile': profile,
        'income_count': Income.objects.filter(user=request.user).count(),
        'expense_count': Expense.objects.filter(user=request.user).count(),
        'savings_rule': rule.rule_type,
    })

@login_required(login_url='login')
def delete_account(request):
    if request.method == 'POST':
        request.user.delete()
        return redirect('index')
    return redirect('profile')

@login_required(login_url='login')
def add_user_view(request):
    if not request.user.is_staff:
        messages.error(request, 'Access denied. Administrator privileges required.')
        return redirect('home')

    if request.method == 'POST':
        username = request.POST['username']
        if User.objects.filter(username=username).exists():
            messages.error(request, 'Username already exists.')
        else:
            new_user = User.objects.create_user(
                username=username,
                email=request.POST['email'],
                password=request.POST['password']
            )
            Profile.objects.create(user=new_user, name=request.POST.get('name', ''))
            messages.success(request, f'User {username} created!')
        return redirect('add_user')

    users_data = []
    for u in User.objects.all().order_by('-last_login', '-date_joined'):
        profile, _ = Profile.objects.get_or_create(user=u)
        rule, _ = Savings.objects.get_or_create(user=u)
        inc_total = Income.objects.filter(user=u).aggregate(Sum('amount'))['amount__sum'] or 0
        exp_total = Expense.objects.filter(user=u).aggregate(Sum('amount'))['amount__sum'] or 0
        users_data.append({
            'user': u,
            'profile': profile,
            'rule': rule,
            'total_income': inc_total,
            'total_expenses': exp_total,
        })

    return render(request, 'add_user.html', {'users_data': users_data})

@login_required(login_url='login')
def delete_user(request, id):
    if not request.user.is_staff:
        messages.error(request, 'Access denied.')
        return redirect('home')
    target_user = get_object_or_404(User, id=id)
    if request.method == 'POST' and target_user != request.user:
        target_user.delete()
        messages.warning(request, 'User deleted.')
    return redirect('add_user')


# ==========================================
# 2. DRF JSON API VIEWS (For React Frontend)
# ==========================================
@api_view(['POST'])
@permission_classes([AllowAny])
def api_login(request):
    user = authenticate(
        username=request.data.get('username'),
        password=request.data.get('password'),
    )
    if not user:
        return Response({'detail': 'Invalid username or password.'}, status=status.HTTP_400_BAD_REQUEST)

    update_last_login(None, user)
    token, _ = Token.objects.get_or_create(user=user)
    Profile.objects.get_or_create(user=user)
    return Response({'token': token.key, 'user': UserSerializer(user).data})

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def api_register(request):
    username = request.data.get('username')
    password = request.data.get('password')
    if not username or not password:
        return Response({'detail': 'Username and password are required.'}, status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(username=username).exists():
        return Response({'detail': 'Username is already taken.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.create_user(
        username=username,
        email=request.data.get('email', ''),
        password=password,
    )
    Profile.objects.create(user=user, name=request.data.get('name', ''))
    Saving.objects.create(user=user)
    update_last_login(None, user)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, 'user': UserSerializer(user).data}, status=status.HTTP_201_CREATED)

class IncomeViewSet(viewsets.ModelViewSet):
    serializer_class = IncomeSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Income.objects.filter(user=self.request.user).order_by('-date_received', '-id')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Expense.objects.filter(user=self.request.user).order_by('-date_spent', '-id')

    def perform_create(self, serializer):
     serializer.save(user=self.request.user)
@api_view(['GET', 'PUT'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def api_savings(request):
    savings, _ = Savings.objects.get_or_create(user=request.user)
    if request.method == 'GET':
        return Response(SavingsSerializer(savings).data)

    serializer = SavingsSerializer(savings, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET', 'PUT'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def api_profile(request):
    profile, _ = Profile.objects.get_or_create(user=request.user)
    if request.method == 'GET':
        return Response(UserSerializer(request.user).data)

    new_username = request.data.get('username', request.user.username).strip()
    if new_username != request.user.username and User.objects.filter(username=new_username).exists():
        return Response({'detail': 'Username is already taken.'}, status=status.HTTP_400_BAD_REQUEST)

    request.user.username = new_username
    request.user.email = request.data.get('email', request.user.email)
    new_pw = request.data.get('new_password')
    if new_pw:
        request.user.set_password(new_pw)
    request.user.save()

    profile.name = request.data.get('name', profile.name)
    profile.save()
    return Response(UserSerializer(request.user).data)

@api_view(['GET', 'POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def api_admin_users(request):
    if not request.user.is_staff:
        return Response({'detail': 'Administrator access required.'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        users = User.objects.select_related('profile').order_by('-last_login', '-date_joined')
        return Response(UserSerializer(users, many=True).data)

    username = request.data.get('username')
    password = request.data.get('password')
    if not username or not password:
        return Response({'detail': 'Username and password are required.'}, status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(username=username).exists():
        return Response({'detail': 'Username already exists.'}, status=status.HTTP_400_BAD_REQUEST)

    new_user = User.objects.create_user(
        username=username,
        email=request.data.get('email', ''),
        password=password,
        is_staff=bool(request.data.get('is_staff', False)),
    )
    Profile.objects.create(user=new_user, name=request.data.get('name', ''))
    Savings.objects.create(user=new_user)
    return Response(UserSerializer(new_user).data, status=status.HTTP_201_CREATED)

@api_view(['GET', 'PUT', 'DELETE'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def api_admin_user_detail(request, pk):
    if not request.user.is_staff:
        return Response({'detail': 'Administrator access required.'}, status=status.HTTP_403_FORBIDDEN)

    target_user = get_object_or_404(User, pk=pk)
    profile, _ = Profile.objects.get_or_create(user=target_user)
    savings, _ = Savings.objects.get_or_create(user=target_user)

    if request.method == 'GET':
        user_incomes = Income.objects.filter(user=target_user).order_by('-date_received', '-id')
        user_expenses = Expense.objects.filter(user=target_user).order_by('-date_spent', '-id')
        total_income = float(user_incomes.aggregate(Sum('amount'))['amount__sum'] or 0)
        total_expenses = float(user_expenses.aggregate(Sum('amount'))['amount__sum'] or 0)

        return Response({
            'user': UserSerializer(target_user).data,
            'savings': SavingsSerializer(savings).data,
            'summary': {
                'total_income': total_income,
                'total_expenses': total_expenses,
                'actual_saved': float(savings.amount_saved),
                'available_balance': total_income - total_expenses - float(savings.amount_saved),
                'income_count': user_incomes.count(),
                'expense_count': user_expenses.count(),
            },
            'incomes': IncomeSerializer(user_incomes, many=True).data,
            'expenses': ExpenseSerializer(user_expenses, many=True).data,
        })

    if request.method == 'PUT':
        new_username = request.data.get('username', target_user.username).strip()
        if new_username != target_user.username and User.objects.filter(username=new_username).exists():
            return Response({'detail': 'Username is already taken.'}, status=status.HTTP_400_BAD_REQUEST)

        target_user.username = new_username
        target_user.email = request.data.get('email', target_user.email)
        if 'is_staff' in request.data:
            target_user.is_staff = bool(request.data['is_staff'])
        if 'is_active' in request.data:
            target_user.is_active = bool(request.data['is_active'])

        new_password = request.data.get('password')
        if new_password:
            target_user.set_password(new_password)

        target_user.save()
        profile.name = request.data.get('name', profile.name)
        profile.save()
        return Response(UserSerializer(target_user).data)

    if request.method == 'DELETE':
        if target_user == request.user:
            return Response({'detail': 'You cannot delete your own logged-in admin account.'}, status=status.HTTP_400_BAD_REQUEST)
        target_user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
