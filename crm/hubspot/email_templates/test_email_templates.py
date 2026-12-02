"""Checks the nurture email templates against the email rules in docs/brand.md."""
import pathlib, re, sys, unittest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
import build  # noqa: E402

DESIGNED = (1, 2, 3, 4)
PLAIN = (5,)
ALL = DESIGNED + PLAIN
# Every colour docs/brand.md allows in an email: light tokens, dark tokens, white.
TOKEN_HEX = {
    "#f4f1ea", "#ffffff", "#191816", "#55524b", "#d9d4c8", "#0e4f52", "#e4ecea",
    "#121413", "#1c1f1e", "#f1eee7", "#aaa69c", "#3a3e3c", "#7fd0cc", "#0b2a2b", "#1d3233",
}
UTM = ("utm_source=hubspot", "utm_medium=email", "utm_campaign=nurture_below_threshold")


def template(n):
    return (HERE / f"roadwren-nurture-{n}.html").read_text()


class EmailTemplates(unittest.TestCase):
    def test_committed_files_match_the_generator(self):
        for n in ALL:
            self.assertEqual(template(n), build.render(n), f"email {n}: run build.py and commit")

    def test_hubspot_requirements(self):
        for n in ALL:
            t = template(n)
            self.assertIn("templateType: email", t)
            for token in ("{{ unsubscribe_link }}", "{{ unsubscribe_link_all }}",
                          "{{ site_settings.company_name }}", "{{ site_settings.company_street_address_1 }}",
                          "{{ site_settings.company_city }}", "{{ site_settings.company_state }}",
                          "{{ site_settings.company_zip }}", '{% text "preview_text"'):
                self.assertIn(token, t, f"email {n} is missing {token}")

    def test_body_is_70_to_130_words(self):
        for n in ALL:
            self.assertTrue(70 <= build.body_words(n) <= 130, f"email {n}: {build.body_words(n)} words")

    def test_one_button_on_designed_emails_and_none_on_the_plain_one(self):
        for n in DESIGNED:
            self.assertEqual(template(n).count("<v:roundrect"), 1, f"email {n}")
        for n in PLAIN:
            self.assertEqual(template(n).count("<v:roundrect"), 0, f"email {n}")

    def test_every_site_link_carries_the_utm_set(self):
        for n in ALL:
            links = re.findall(r'href="(https://roadwren-demo\.vercel\.app[^"]*)"', template(n))
            self.assertTrue(links, f"email {n} has no site link")
            for href in links:
                for part in UTM + (f"utm_content=e{n}_",):
                    self.assertIn(part, href, f"email {n}: {href}")

    def test_the_ask_email_offers_only_real_fleet_bands(self):
        bands = re.findall(r"&fleet=([^\"&]+)", template(5))
        self.assertEqual(bands, ["20-49", "50-199", "200-499"])

    def test_images_have_alt_text_and_exist_on_the_site(self):
        for n in ALL:
            for tag in re.findall(r"<img[^>]+>", template(n)):
                alt = re.search(r'alt="([^"]*)"', tag)
                self.assertTrue(alt and len(alt.group(1)) > 20, f"email {n}: image needs real alt text")
                name = re.search(r'src="https://roadwren-demo\.vercel\.app/email/([^"]+)"', tag)
                self.assertTrue(name, f"email {n}: image must be hosted on the Roadwren site")
                self.assertTrue((ROOT / "site/public/email" / name.group(1)).exists(), name.group(1))

    def test_only_token_colours(self):
        for n in ALL:
            used = {h.lower() for h in re.findall(r"#[0-9a-fA-F]{6}\b", template(n))}
            self.assertFalse(used - TOKEN_HEX, f"email {n} uses colours outside docs/brand.md: {used - TOKEN_HEX}")

    def test_dark_mode_and_phone_styles_exist(self):
        for n in ALL:
            t = template(n)
            self.assertIn("prefers-color-scheme: dark", t)
            self.assertIn("max-width:620px", t)
            self.assertIn('name="color-scheme" content="light dark"', t)

    def test_no_text_below_12px_and_body_at_16px(self):
        for n in ALL:
            t = template(n)
            sizes = [int(s) for s in re.findall(r"font-size:(\d+)px", t)]
            self.assertTrue(all(s >= 12 or s == 1 for s in sizes), f"email {n}: {sorted(set(sizes))}")
            self.assertIn("font-size:16px;line-height:24px", t)

    def test_personal_details_always_have_a_fallback(self):
        for n in ALL:
            t = template(n)
            self.assertIn("Hi {{ personalization_token('contact.firstname', 'there') }},", t, f"email {n}")
            # A bare contact token would print nothing for a contact with an empty field.
            self.assertEqual(re.findall(r"\{\{\s*contact\.", t), [], f"email {n} has a token with no fallback")
            for prop, fallback in re.findall(r"personalization_token\('([^']+)', '([^']*)'\)", t):
                self.assertTrue(fallback.strip(), f"email {n}: {prop} has an empty fallback")
        self.assertIn("personalization_token('contact.company', 'your shop')", template(5))

    def test_voice_rules(self):
        for n in ALL:
            t = template(n)
            self.assertNotIn(chr(8212), t, f"email {n} has an em dash")
            text = re.sub(r"<[^>]+>", " ", t)
            self.assertNotIn("!", re.sub(r"<!--.*?-->", "", text, flags=re.S).replace("!important", ""), f"email {n}")
            for label in re.findall(r'<a class="bt"[^>]*>([^<]+)</a>', t):
                self.assertNotIn(label, ("Learn more", "Get started", "Submit"))
            self.assertIn("Dana Ruiz", t)


if __name__ == "__main__":
    unittest.main()
