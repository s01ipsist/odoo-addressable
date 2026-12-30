# Managing the Odoo Apps Store listing

How to put a new Odoo series on the store, and how to change what a listing says.

- **Dashboard:** <https://apps.odoo.com/apps/dashboard/repos> (sign in with the
  Odoo account that publishes the module)
- **Listing:** `https://apps.odoo.com/apps/modules/<series>/addressable_autocomplete`,
  e.g. [20.0](https://apps.odoo.com/apps/modules/20.0/addressable_autocomplete)

The store reads this GitHub repo. Each Odoo series is registered separately, as
the repo URL plus that series' generated branch.

## Add a new Odoo series

1. Add support on `main` and merge it. See
   [Adding a new Odoo series](releasing.md#adding-a-new-odoo-series-eg-210).
2. Check that the `release-branches` workflow created the branch:
   `git ls-remote --heads origin 21.0`.
3. In the dashboard, register the repo again with the new branch after the `#`:

   ```
   ssh://git@github.com/s01ipsist/odoo-addressable.git#21.0
   ```

   Match the format of the entries already there. Odoo wants the SSH URL even
   though this repo is public. (A private repo would also need to give GitHub
   user `online-odoo` read access.)
4. Open the listing for the new series and check the version, description and
   images.

This is once per series. Later releases reuse the same entry.

## Update the listing

Nothing on the listing page is typed into the dashboard. Edit these files on
`main`, never on a series branch:

| On the listing | File in `addressable_autocomplete/` |
| --- | --- |
| Main description | `static/description/index.html` (ASCII only; use HTML entities) |
| Title, summary, version, website, licence | `__manifest__.py` |
| Banner and icon | `static/description/banner.png`, `icon.png`; see [listing-assets.md](listing-assets.md) |
| Screenshots | `static/description/screenshot-*.png`; run `test/capture-screenshots.sh` |

The manifest also has a `description`. The store shows `index.html` instead, but
keep the two consistent.

Then:

1. Merge to `main`. CI regenerates every series branch, so all listings get the
   change.
2. The store shows it after it next scans the repo. If a listing stays out of
   date, check its entry in the dashboard for scan errors. A manifest error can
   unpublish the module.
3. Check the live page for each series.

### When the API adds a country

Update the coverage text in `index.html` (three places), `__manifest__.py`
(`summary` and `description`), the root `README.md` and
[country-mapping.md](country-mapping.md). The supported list is at
<https://www.addressable.dev/llms.txt>.

## References

- [Apps Store FAQ](https://apps.odoo.com/apps/faq): repository URLs and access
- [Vendor guidelines](https://apps.odoo.com/apps/vendor-guidelines): manifest and
  listing rules
- [odoo-apps-compliance.md](odoo-apps-compliance.md): our review against them
