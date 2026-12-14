from django import forms

from .models import Review


class ReviewForm(forms.ModelForm):
    class Meta:
        model = Review
        fields = ['email', 'rating', 'comment']
        widgets = {
            'email': forms.EmailInput(attrs={'autocomplete': 'email', 'placeholder': 'nume@exemplu.ro'}),
            'comment': forms.Textarea(attrs={'rows': 5, 'placeholder': 'Scrie părerea ta despre comunitate…'}),
        }
        help_texts = {
            'rating': 'Alege o notă de la 1 la 5.',
        }
