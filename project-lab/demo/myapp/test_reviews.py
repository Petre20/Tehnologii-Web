from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from .models import Review


class ReviewTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.review = Review.objects.create(
            email='student@example.com', rating=4, comment='O comunitate utilă.',
        )

    def review_data(self, **overrides):
        return {'email': 'nou@example.com', 'rating': '5', 'comment': 'Foarte util!', **overrides}

    def test_home_displays_reviews_newest_first_and_escapes_comments(self):
        Review.objects.filter(pk=self.review.pk).update(date=timezone.now() - timedelta(days=1))
        latest = Review.objects.create(email='recent@example.com', rating=5, comment='<script>alert(1)</script>')
        response = self.client.get(reverse('home'))
        self.assertEqual(list(response.context['reviews']), [latest, self.review])
        self.assertContains(response, '&lt;script&gt;alert(1)&lt;/script&gt;')
        self.assertNotContains(response, '<script>alert(1)</script>')
        self.assertContains(response, 'Notă: 5/5')
        for action in ('update_review', 'delete_review'):
            self.assertContains(response, reverse(action, args=[latest.pk]))

    def test_home_displays_an_empty_state(self):
        Review.objects.all().delete()
        response = self.client.get(reverse('home'))
        self.assertContains(response, 'Nu există încă recenzii.')
        self.assertContains(response, reverse('submit_review'))

    def test_submission_form_has_csrf_and_all_fields(self):
        response = self.client.get(reverse('submit_review'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'csrfmiddlewaretoken')
        for field in ('email', 'rating', 'comment'):
            self.assertContains(response, f'name="{field}"')

    def test_valid_submission_is_saved_and_redirects(self):
        response = self.client.post(reverse('submit_review'), self.review_data(), follow=True)
        self.assertRedirects(response, reverse('home'))
        created = Review.objects.get(email='nou@example.com')
        self.assertEqual(created.rating, 5)
        self.assertEqual(created.comment, 'Foarte util!')
        self.assertIsNotNone(created.date)
        self.assertContains(response, 'Recenzia a fost adăugată.')
        self.assertEqual(Review.objects.count(), 2)

    def test_invalid_submissions_preserve_input_and_do_not_create_records(self):
        for field, value in [('email', 'invalid'), ('email', ''), ('rating', '0'),
                             ('rating', '6'), ('rating', 'abc'), ('comment', '   '), ('comment', '')]:
            with self.subTest(field=field, value=value):
                response = self.client.post(reverse('submit_review'), self.review_data(**{field: value}))
                self.assertEqual(response.status_code, 200)
                self.assertIn(field, response.context['form'].errors)
                self.assertTrue(response.context['form'].is_bound)
                self.assertEqual(Review.objects.count(), 1)

    def test_empty_post_is_a_bound_invalid_form(self):
        response = self.client.post(reverse('submit_review'), {})
        self.assertTrue(response.context['form'].is_bound)
        self.assertEqual(set(response.context['form'].errors), {'email', 'rating', 'comment'})
        self.assertEqual(Review.objects.count(), 1)

    def test_edit_page_is_prefilled_and_does_not_change_data_on_get(self):
        response = self.client.get(reverse('update_review', args=[self.review.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context['form'].initial['email'], self.review.email)
        self.assertEqual(response.context['form'].initial['rating'], self.review.rating)
        self.assertEqual(response.context['form'].initial['comment'], self.review.comment)
        self.assertFalse(response.context['form'].is_bound)
        self.assertEqual(Review.objects.count(), 1)

    def test_edit_updates_the_same_record_and_preserves_creation_date(self):
        date = self.review.date
        response = self.client.post(reverse('update_review', args=[self.review.pk]), self.review_data(), follow=True)
        self.assertRedirects(response, reverse('home'))
        self.review.refresh_from_db()
        self.assertEqual(self.review.email, 'nou@example.com')
        self.assertEqual(self.review.rating, 5)
        self.assertEqual(self.review.comment, 'Foarte util!')
        self.assertEqual(self.review.date, date)
        self.assertEqual(Review.objects.count(), 1)
        self.assertContains(response, 'Recenzia a fost actualizată.')

    def test_invalid_edit_leaves_the_saved_record_unchanged(self):
        response = self.client.post(reverse('update_review', args=[self.review.pk]), self.review_data(rating='6'))
        self.assertEqual(response.status_code, 200)
        self.assertIn('rating', response.context['form'].errors)
        self.review.refresh_from_db()
        self.assertEqual(self.review.email, 'student@example.com')
        self.assertEqual(self.review.rating, 4)
        self.assertEqual(self.review.comment, 'O comunitate utilă.')

    def test_delete_get_only_shows_confirmation_and_cancel(self):
        response = self.client.get(reverse('delete_review', args=[self.review.pk]))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, self.review.email)
        self.assertContains(response, 'Confirmă ștergerea')
        self.assertContains(response, f'href="{reverse("home")}#reviews"')
        self.assertContains(response, 'csrfmiddlewaretoken')
        self.assertTrue(Review.objects.filter(pk=self.review.pk).exists())

    def test_confirmed_delete_removes_only_the_selected_record(self):
        other = Review.objects.create(email='other@example.com', rating=3, comment='Altă recenzie.')
        response = self.client.post(reverse('delete_review', args=[self.review.pk]), follow=True)
        self.assertRedirects(response, reverse('home'))
        self.assertFalse(Review.objects.filter(pk=self.review.pk).exists())
        self.assertTrue(Review.objects.filter(pk=other.pk).exists())
        self.assertContains(response, 'Recenzia a fost ștearsă.')

    def test_missing_reviews_return_404_for_get_and_post(self):
        for action in ('update_review', 'delete_review'):
            url = reverse(action, args=[999999])
            with self.subTest(action=action):
                self.assertEqual(self.client.get(url).status_code, 404)
                self.assertEqual(self.client.post(url, self.review_data()).status_code, 404)

    def test_unsupported_methods_do_not_modify_the_database(self):
        urls = [reverse('submit_review'), reverse('update_review', args=[self.review.pk]),
                reverse('delete_review', args=[self.review.pk])]
        for url in urls:
            with self.subTest(url=url):
                self.assertEqual(self.client.delete(url).status_code, 405)
        self.assertEqual(Review.objects.count(), 1)

    def test_all_mutation_forms_enforce_csrf(self):
        client = Client(enforce_csrf_checks=True)
        for action in ('submit_review', 'update_review', 'delete_review'):
            url = reverse(action, args=[self.review.pk]) if action != 'submit_review' else reverse(action)
            with self.subTest(action=action):
                client.get(url)
                count = Review.objects.count()
                self.assertEqual(client.post(url, self.review_data()).status_code, 403)
                self.assertEqual(Review.objects.count(), count)
                data = self.review_data(csrfmiddlewaretoken=client.cookies['csrftoken'].value)
                self.assertEqual(client.post(url, data).status_code, 302)

    def test_model_update_and_delete_helpers_persist_changes(self):
        self.review.update_review('updated@example.com', 2, 'Actualizat prin model.')
        self.review.refresh_from_db()
        self.assertEqual(self.review.email, 'updated@example.com')
        self.assertEqual(self.review.rating, 2)
        self.assertEqual(self.review.comment, 'Actualizat prin model.')
        review_id = self.review.pk
        self.review.delete_review()
        self.assertFalse(Review.objects.filter(pk=review_id).exists())

    def test_model_update_validates_before_saving(self):
        with self.assertRaises(ValidationError):
            self.review.update_review('invalid', 6, '')
        self.review.refresh_from_db()
        self.assertEqual(self.review.email, 'student@example.com')
        self.assertEqual(self.review.rating, 4)

    def test_database_rejects_ratings_outside_the_range(self):
        for rating in (0, 6):
            with self.subTest(rating=rating):
                with self.assertRaises(IntegrityError), transaction.atomic():
                    Review.objects.create(email='test@example.com', rating=rating, comment='Invalid')
