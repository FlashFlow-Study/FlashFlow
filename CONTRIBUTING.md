# Contributing to FlashFlow Study 

Thank you for helping build **FlashFlow Study** (`flashflowstudy.com`)! We welcome bug fixes, new study features, UI improvements, and documentation updates.

Looking for somewhere to start? Check the issues labelled [`good first issue`](https://github.com/FlashFlow-Study/FlashFlow/contribute).

## How to Contribute

1. **Fork & Branch:** Fork the repository and create a new branch from `main` for your changes.
2. **Make Your Changes:** Keep pull requests focused on a single feature or bug fix.
3. **Check Your Work:** Run the commands in [Before Opening a Pull Request](#before-opening-a-pull-request).
4. **Open a Pull Request:** Submit your PR against the `main` branch with a clear description of what you changed and why.
5. **Sign the CLA:** Every contributor must sign our [Contributor License Agreement (CLA)](CLA.md) before a pull request can be merged. See [Signing the CLA](#signing-the-cla) below.

## Local Setup

```bash
npm install
npm run dev
```

## Before Opening a Pull Request

```bash
npm run lint
npm test
npm run build
```

All three need to pass, as they also run automatically on every pull request.

## Signing the CLA

> [!IMPORTANT]
> Pull requests can't be merged until you've signed the CLA.

When you open a pull request, the CLA bot comments with a link to the agreement. To sign, reply with this exact sentence in a new comment:

`I have read the CLA Document and I hereby sign the CLA`

The check should turn green within a minute. You only need to sign once. If it doesn't update, comment `recheck`.

## Writing a Good Pull Request

The PR template asks for three things:

- **What:** the files and behaviour you changed.
- **Why:** the reason, with a link to the issue (for example `fixes #44`).
- **Testing:** the commands you ran and their results.

### Example

> **What**
>
> Added `src/lib/authReturnTo.test.js` covering `safeReturnTo()`: safe same-origin paths, preserved query parameters, and rejection of foreign origins, protocol-relative URLs, backslash paths and non-http(s) schemes.
>
> **Why**
>
> `safeReturnTo()` is the single open-redirect guard shared by the auth pages and it had no focused tests (issue #44). These cases pin the rejection behaviour so it can't silently change.
>
> **Testing**
>
> `npx vitest run src/lib/authReturnTo.test.js` - 10 passed.

Small PRs that fix one thing are reviewed fastest. If you're unsure whether a change fits, open an issue first.

## Licensing & Commercial Rights

* **Open-Source Code:** This repository is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. See [LICENSE](LICENSE) for full details.
* **Why a CLA is Required:** Signing the [CLA](CLA.md) allows the project maintainer to keep the codebase open under AGPL-3.0 while retaining the right to commercially host and monetise **flashflowstudy.com** in the future.
* **Brand Assets:** The **FlashFlow Study** name, domain (`flashflowstudy.com`), and logos remain the exclusive property of the project author.
