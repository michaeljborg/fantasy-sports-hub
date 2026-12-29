# Invite codes

The site is invite-only. Every page needs a valid invite code, and each person gets their own.

## For users

1. Open the site. You'll see an **Invite only** page.
2. Enter the code you were sent and press **Enter**. You land on the page you were trying to open.

You enter the code once per browser, and it's remembered for a year. On a new device, or after clearing cookies, enter it again.

If the page says **That code isn't valid**, check for typos and extra spaces. If it still fails, your code may have been removed, so ask for a new one.

Keep your code to yourself. Anyone who has it can get in.

## For the owner

All codes live in one Vercel environment variable, `ACCESS_CODES`, as comma-separated `name:code` pairs:

```
ACCESS_CODES=mike:Xk2pQ9...,sam:9QaLm4...
```

- The **name** is just a label for you. Users never see it.
- The **code** must be at least 16 characters. Shorter codes are ignored.
- If the list is empty or missing, nobody can get in. The exception is `pnpm dev`, where an empty list turns the gate off.

### Add a person

1. Make a code:
   ```
   node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"
   ```
2. Add `name:code` to the current list, which you can reveal in the dashboard under **Project → Settings → Environment Variables**. Each save replaces the whole list.
3. Save the full list for Production and Preview, in the dashboard or with this command. It asks for the value, so the codes stay out of your shell history:
   ```
   vercel env add ACCESS_CODES --environment production,preview --no-sensitive --force
   ```
4. Redeploy, because changes only apply to new deployments: **Deployments → latest production → Redeploy**.
5. Send the person their code privately.

The variable is stored as normal, not Sensitive, so anyone who can open the Vercel project can see the codes.

### Remove a person

Delete their `name:code` pair, then save and redeploy (steps 3 and 4). They're locked out at the next page load. Nobody else is affected.

## How it works

1. `src/proxy.ts` checks every request except build assets and the app icon files. Without a valid code, pages redirect to `/access` and API routes return 401.
2. The form posts to `/api/access`. A valid code sets an encrypted, httpOnly cookie (`fsh_access`).
3. The cookie's code is checked against `ACCESS_CODES` on every request.

The logic is in `src/lib/access.ts`. The cookie is encrypted with `SESSION_SECRET`, so changing that secret makes everyone enter their code again and sign in to Yahoo again. Why the gate exists: [REVIEW](REVIEW.md), 1.5.
