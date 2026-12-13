from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone

PAYMENT_CHOICES = [
    ('M-Pesa', 'M-Pesa'),
    ('Bank Transfer', 'Bank Transfer'),
    ('Cash', 'Cash'),
    ('Card', 'Card'),
    ('Airtel Money', 'Airtel Money'),
]

class Income(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='incomes')
    occupation = models.CharField(max_length=100, default='General')
    source = models.CharField(max_length=100, default='General')
    payment_mode = models.CharField(max_length=30, choices=PAYMENT_CHOICES, default='M-Pesa')
    amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    date_received = models.DateField(default=timezone.now)

    def __str__(self):
        return f"{self.user.username} - {self.occupation}"

class Expense(models.Model):
    CATEGORY_CHOICES = [
        ('Food', 'Food'),
        ('Transport', 'Transport'),
        ('Rent', 'Rent'),
        ('Shopping', 'Shopping'),
        ('Bills', 'Bills'),
        ('Entertainment', 'Entertainment'),
        ('Education', 'Education'),
        ('Others', 'Others'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='expenses')
    expense_type = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='Others')
    description = models.CharField(max_length=200, default='')
    payment_mode = models.CharField(max_length=30, choices=PAYMENT_CHOICES, default='M-Pesa')
    amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    date_spent = models.DateField(default=timezone.now)

    def __str__(self):
        return f"{self.user.username} - {self.expense_type}"

class Savings(models.Model):
    RULE_CHOICES = [
        ('80/20', '80/20 Rule'),
        ('70/20', '70/20 Rule'),
        ('60/30/20', '60/30/20 Rule'),
        ('custom', 'Custom Amount'),
    ]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='savings_rule')
    rule_type = models.CharField(max_length=20, choices=RULE_CHOICES, default='80/20')
    monthly_target_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    amount_saved = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} - {self.rule_type}"

class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    name = models.CharField(max_length=100, default='', blank=True)

    def __str__(self):
        return self.user.username
