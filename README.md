# রক্তের বন্ধন জামালপুর

A static multi-page community blood donor platform using HTML, CSS, Vanilla JavaScript, Firebase Authentication, and Cloud Firestore.

## Images

Upload image files manually into the repository-root `img/` directory. Vercel serves this directory at `/img/`. Reference images with root-relative paths such as `/img/member/firstmember.jpg`. Use `/img/placeholder.svg` as a fallback for missing images.

The project does not include an Image Manager, GitHub image API integration, GitHub token, or Firebase Storage image upload workflow.

## Local development

- `npm run build` — validates JavaScript syntax and local HTML/CSS asset references.
- `npm run serve` — serves the static site at port 8080 (requires Python 3).

## Vercel deployment

Deploy the project root to Vercel. The static pages and `/img/` assets are served directly.

The admin panel uses the Firebase Firestore client SDK directly for permitted role updates. No custom Vercel API routes or Firebase Admin SDK are required. See “Admin permissions without custom API” below.

## Firebase

The browser Firebase configuration is in `js/firebase.js`. It contains Firebase web-app configuration, not an Admin SDK private key. Review `firestore.rules` before production deployment and ensure access is restricted according to your membership workflow.


## Vercel deployment checklist

1. In Vercel, set **Root Directory** to `RoktoJP-main` if the repository contains this folder, or to `.` if the files are at the repository root.
2. Framework Preset: **Other**. Build Command: `npm run build`. Output Directory: `.`. Install Command: `npm install`.
3. In Firebase Authentication, enable **Email/Password** and add the deployed `*.vercel.app` hostname under **Authorized domains**.
4. In Firebase Console → Firestore Database → Rules, publish the rules from `firestore.rules`.
5. Redeploy after pushing the changes. JavaScript and HTML now use non-cacheable response headers to avoid stale authentication scripts.

The Firebase web configuration in `js/firebase.js` identifies the Firebase project. It does not grant permission to enable Authentication providers or publish Firestore rules; those steps must be completed by a project administrator.


## Admin permissions without custom API

The admin panel updates existing user roles directly with the Firebase Firestore client SDK. No Vercel `/api/*` route or Firebase Admin SDK is used. Publish the included `firestore.rules` in Firebase Console before using role management. A user must register normally first; the Super Admin can then change that user's role and account status from User Management. Creating Firebase Authentication accounts for other people is intentionally not offered from the client-only admin panel.
