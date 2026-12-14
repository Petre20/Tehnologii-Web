from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_http_methods

from .forms import ReviewForm
from .models import Review


def loadingscreen(request):
    return render(request, 'html/loading.html')


def login(request):
    return render(request, 'html/login.html')


def register(request):
    return render(request, 'html/register.html')


def home(request):
    reviews = Review.objects.all()
    return render(request, 'html/home.html', {'reviews': reviews})


def chatbot(request):
    return render(request, 'html/chatbot.html')


def universities(request):
    return render(request, 'html/universities.html')


def galerie(request):
    return render(request, 'html/galerie.html')


def technologies(request):
    return render(request, 'html/technologies.html')


def contact(request):
    return render(request, 'html/contact.html')


def books(request):
    return render(request, 'html/books.html')


@require_http_methods(['GET', 'POST'])
def submit_review(request):
    form = ReviewForm(request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Recenzia a fost adăugată.')
        return redirect('home')
    return render(request, 'html/submit_review.html', {'form': form})


@require_http_methods(['GET', 'POST'])
def update_review(request, review_id):
    review = get_object_or_404(Review, pk=review_id)
    form = ReviewForm(request.POST if request.method == 'POST' else None, instance=review)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Recenzia a fost actualizată.')
        return redirect('home')
    return render(request, 'html/update_review.html', {'form': form, 'review': review})


@require_http_methods(['GET', 'POST'])
def delete_review(request, review_id):
    review = get_object_or_404(Review, pk=review_id)
    if request.method == 'POST':
        review.delete_review()
        messages.success(request, 'Recenzia a fost ștearsă.')
        return redirect('home')
    return render(request, 'html/delete_review.html', {'review': review})
