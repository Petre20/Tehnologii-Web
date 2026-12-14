from django.db import models

class Review(models.Model):
    email = models.EmailField('Email')
    rating = models.IntegerField('Notă', choices=[(i, i) for i in range(1, 6)])
    comment = models.TextField('Comentariu')
    date = models.DateTimeField('Data trimiterii', auto_now_add=True)

    class Meta:
        ordering = ['-date', '-pk']
        verbose_name = 'recenzie'
        verbose_name_plural = 'recenzii'
        constraints = [
            models.CheckConstraint(
                condition=models.Q(rating__gte=1, rating__lte=5),
                name='review_rating_between_1_and_5',
            ),
        ]

    def __str__(self):
        return f'{self.email}: {self.rating}/5'

    def update_review(self, email, rating, comment):
        self.email = email
        self.rating = rating
        self.comment = comment
        self.full_clean()
        self.save(update_fields=['email', 'rating', 'comment'])

    def delete_review(self):
        self.delete()
