# OpScout

OpScout is a client-side OpenShift operator catalog for consultants. Pick an operator source, filter packages by name, and open a package to see its channels, versions, default channel, which build is latest in each channel, the OpenShift versions that build supports, and the provider. Choose a cluster version to see the default channel and the latest version for that release, then copy a Subscription for it.

Package and bundle data comes from the [Red Hat Ecosystem Catalog](https://catalog.redhat.com) (Pyxis). The app does not have a backend. The browser calls the public catalog API directly.

## Run locally

Node.js 20 or newer is required.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

Other scripts:

```bash
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`. `npm run preview` serves that build locally.

## Deploy to Vercel

The project is a standard Vite app. No environment variables or serverless functions are required.

1. Push this directory to a Git repository.
2. In Vercel, import the repository.
3. If this folder is not the repository root, set the root directory to the folder that contains `package.json`.
4. Framework preset: **Vite**.
5. Build command: `npm run build`.
6. Output directory: `dist`.
7. Deploy.

Vercel serves `dist/index.html` for the site. The app does not use client-side routes, so no rewrite rules are required.

From the Vercel CLI, in this directory:

```bash
npx vercel
```

## How the catalog is loaded

Sources, defaulting to `redhat-operators`:

- `redhat-operators`
- `certified-operators`
- `community-operators`
- `redhat-marketplace`

Packages for the selected source:

```text
GET https://catalog.redhat.com/api/containers/v1/operators/packages?filter=source==SOURCE&page_size=100
```

The app follows `page` until every package is loaded, then keeps that list in memory and in `localStorage` (`opscout.v2.packages.<source>`). Switching back to a source, or opening the app again, shows the saved list immediately and refreshes it in the background. The search box filters that list by package name in the browser.

Opening a package loads its bundles:

```text
GET https://catalog.redhat.com/api/containers/v1/operators/bundles?filter=package==PACKAGE_NAME and organization==SOURCE&page_size=100
```

`organization` is the same value as the selected source, so a package name that exists in more than one catalog does not mix channels. Requests are paginated until the catalog's `total` is covered. Responses ask only for the fields the drawer uses (`include=data.channel_name,data.csv_display_name,...`), because a full bundle document is large. Opened operators are cached per source and package in memory and in `localStorage` (up to 12 grouped details). A later visit shows the saved operator immediately, then refreshes it. Retry clears that saved copy and loads again.

Each API row is one bundle for one channel on one OpenShift release. The drawer groups those rows by channel and version, and shows one channel at a time. OpenShift support is collapsed into ranges such as 4.12–4.16. **Latest only** keeps the versions flagged with `latest_in_channel`. A channel is marked **Default** when `is_default_channel` is set. If that changes between releases, the channel says which OpenShift versions it is the default for. The provider comes from the bundle `provider` field, and the title prefers `csv_display_name`.

The **Cluster** control accepts OpenShift 4.12 through 4.23 and 5.0 through 5.2. With a release selected, the drawer keeps the channels that list that release, opens the channel that is default for it, and highlights the version that is latest on it. The install card names that channel, version, and starting CSV. **Copy manifest** writes a Subscription (`installPlanApproval: Manual`, namespace `openshift-operators`). **Copy fields** writes the package, channel, starting CSV, and source. Open a version for the same copy actions plus `replaces`, `skip_range`, and `skips` when the catalog publishes them. The same version can list different skip ranges on different OpenShift releases; the drawer shows each distinct value.

The address bar keeps the view: `source`, `q`, `package`, `channel`, and `ocp`. A refresh or a copied link opens the same operator. Default catalog with no search and no open package stays at `/`.

The catalog link searches the package on https://catalog.redhat.com.
