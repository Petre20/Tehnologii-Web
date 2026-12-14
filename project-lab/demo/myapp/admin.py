from django.contrib import admin

from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ['email', 'rating', 'date']
    list_filter = ['rating', 'date']
    search_fields = ['email', 'comment']
    readonly_fields = ['date']
