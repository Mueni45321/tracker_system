
from django.contrib import admin
from django.contrib.auth.models import User
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import Income, Expense, Savings, Profile

class ProfileInline(admin.StackedInline):
    model = Profile
    can_delete = False
    verbose_name_plural = 'Profile Information'

class CustomUserAdmin(BaseUserAdmin):
    inlines = (ProfileInline,)
    list_display = ('username', 'get_full_name', 'email', 'is_staff', 'last_login', 'date_joined')
    list_filter = ('is_staff', 'is_active')
    search_fields = ('username', 'email', 'profile__name')
    ordering = ('-last_login', '-date_joined')

    def get_full_name(self, obj):
        return obj.profile.name if hasattr(obj, 'profile') and obj.profile.name else '—'
    get_full_name.short_description = 'Full Name'

# Re-register User with our custom view
admin.site.unregister(User)
admin.site.register(User, CustomUserAdmin)

# 2. Income Admin Table
@admin.register(Income)
class IncomeAdmin(admin.ModelAdmin):
    list_display = ('user', 'occupation', 'source', 'amount', 'date_received')
    list_filter = ('date_received', 'user')
    search_fields = ('user__username', 'occupation', 'source')

# 3. Expense Admin Table
@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ('user', 'expense_type', 'description', 'amount', 'date_spent')
    list_filter = ('expense_type', 'date_spent', 'user')
    search_fields = ('user__username', 'description')

# 4. Savings Admin Table
@admin.register(Savings)
class SavingsAdmin(admin.ModelAdmin):
    list_display = ('user', 'rule_type', 'monthly_target_amount', 'amount_saved', 'updated_at')
    list_filter = ('rule_type',)
    search_fields = ('user__username',)
