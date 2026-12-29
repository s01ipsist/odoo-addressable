# Piped into `odoo shell` after install. Points the module at the mock API and
# sets a known admin password so Playwright can log in.
env = self.env  # noqa: F821 (provided by odoo shell)
params = env["ir.config_parameter"].sudo()
# Odoo 20 replaced set_param() with typed setters (set_str(), ...).
set_param = params.set_str if hasattr(params, "set_str") else params.set_param
set_param("addressable_autocomplete.api_key", "test-key")
set_param("addressable_autocomplete.base_url", "http://mock:8000")
set_param("addressable_autocomplete.default_country", "nz")
admin = env.ref("base.user_admin")
admin.password = "admin"
# Odoo's onboarding tour (18+) is irrelevant here, and on 20 it needs
# navigator.clipboard, which is undefined over plain http://odoo:8069. Its error
# dialog then intermittently blocks clicks, so switch the tour off.
if "tour_enabled" in admin._fields:
    admin.tour_enabled = False
env.cr.commit()
print("SEED_OK")
