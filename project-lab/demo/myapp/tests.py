from html.parser import HTMLParser
from urllib.parse import unquote

from django.conf import settings
from django.contrib.staticfiles import finders
from django.contrib.staticfiles.views import serve
from django.test import Client, RequestFactory, TestCase, override_settings
from django.urls import resolve, reverse


class PageParser(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.references = set()
        self.images = []
        self.csrf_token = None
        self.feed(content)

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        for attribute in ('href', 'src', 'action'):
            if attributes.get(attribute):
                self.references.add(attributes[attribute])
        if tag == 'img':
            self.images.append(attributes)
        if tag == 'input' and attributes.get('name') == 'csrfmiddlewaretoken':
            self.csrf_token = attributes['value']


class PortalTests(TestCase):
    pages = {
        'loadingscreen': 'loading',
        'login': 'login',
        'register': 'register',
        'home': 'home',
        'chatbot': 'chatbot',
        'universities': 'universities',
        'galerie': 'galerie',
        'technologies': 'technologies',
        'contact': 'contact',
        'books': 'books',
        'submit_review': 'submit_review',
    }

    def test_all_pages_render_their_templates(self):
        for name, template in self.pages.items():
            with self.subTest(page=name):
                response = self.client.get(reverse(name))
                self.assertEqual(response.status_code, 200)
                self.assertTemplateUsed(response, f'html/{template}.html')
                content = response.content.decode()
                self.assertNotIn('{%', content)
                self.assertNotIn('{{', content)
                self.assertNotIn('../CSS/', content)
                self.assertNotIn('../JS/', content)
                self.assertNotIn('../MEDIA/', content)

    def test_every_internal_link_resolves(self):
        links = set()
        for name in self.pages:
            response = self.client.get(reverse(name))
            links.update(PageParser(response.content.decode()).references)
        for link in links:
            if link.startswith('/') and not link.startswith(settings.STATIC_URL):
                with self.subTest(link=link):
                    self.assertEqual(self.client.get(link).status_code, 200)

    @override_settings(DEBUG=True)
    def test_static_resources_are_discovered_and_served(self):
        resources = set()
        for name in self.pages:
            response = self.client.get(reverse(name))
            resources.update(reference for reference in PageParser(response.content.decode()).references
                             if reference.startswith(settings.STATIC_URL))
        self.assertTrue(resources)
        for resource in resources:
            relative_path = unquote(resource.removeprefix(settings.STATIC_URL))
            with self.subTest(resource=resource):
                self.assertIsNotNone(finders.find(relative_path))
                response = serve(RequestFactory().get(resource), relative_path)
                self.assertEqual(response.status_code, 200)
                self.assertTrue(b''.join(response.streaming_content))
                response.close()

    def test_loading_screen_redirects_to_login(self):
        response = self.client.get(reverse('loadingscreen'))
        self.assertContains(response, f'content="2;url={reverse("login")}"')

    def test_login_receives_the_django_home_url(self):
        response = self.client.get(reverse('login'))
        self.assertContains(response, f'data-home-url="{reverse("home")}"')

    def test_gallery_uses_static_urls_for_all_images(self):
        response = self.client.get(reverse('galerie'))
        images = PageParser(response.content.decode()).images
        self.assertEqual(len(images), 5)
        sources = {image['src'] for image in images}
        self.assertEqual(sources, {f'{settings.STATIC_URL}MEDIA/g{index}.jpeg' for index in range(1, 5)})

    def test_books_is_reachable_from_the_shared_navigation_and_home(self):
        url = reverse('books')
        for page in ('home', 'galerie', 'universities', 'technologies', 'contact', 'books'):
            with self.subTest(page=page):
                self.assertContains(self.client.get(reverse(page)), f'href="{url}"')
        response = self.client.get(url)
        self.assertContains(response, f'href="{url}" aria-current="page"')
        self.assertContains(response, f'src="{settings.STATIC_URL}JS/books.js"')
        for element_id in ('searchForm', 'queryInput', 'searchBtn', 'status', 'results'):
            self.assertContains(response, f'id="{element_id}"')

    def test_register_form_preserves_csrf_protection(self):
        client = Client(enforce_csrf_checks=True)
        url = reverse('register')
        token = PageParser(client.get(url).content.decode()).csrf_token
        self.assertIsNotNone(token)
        self.assertEqual(client.post(url, {}).status_code, 403)
        self.assertEqual(client.post(url, {'csrfmiddlewaretoken': token}).status_code, 200)

    def test_admin_route_is_available(self):
        self.assertRedirects(self.client.get(reverse('admin:index')),
                             f'{reverse("admin:login")}?next={reverse("admin:index")}')

    @override_settings(DEBUG=True)
    def test_uploaded_media_has_a_separate_development_route(self):
        # Test runner-ul importă implicit URL-urile cu DEBUG=False.
        from importlib import reload
        from django.urls import clear_url_caches
        from demo import urls

        original_patterns = urls.urlpatterns
        try:
            reload(urls)
            clear_url_caches()
            match = resolve(f'{settings.MEDIA_URL}example.jpg')
            self.assertEqual(match.kwargs['document_root'], settings.MEDIA_ROOT)
        finally:
            urls.urlpatterns = original_patterns
            clear_url_caches()
