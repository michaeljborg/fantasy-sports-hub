# Invite codes

The site is invite-only. Every page needs a valid invite code, and each person gets their own.

## For users

1. Open the site. You'll see an **Invite only** page.
2. Enter the code you were sent and press **Enter**.
3. You land on the page you were trying to open, and the browser remembers you for a year.

You only enter the code once per browser. On a new device or browser, or after clearing cookies, enter it again.

If the page says **That code isn't valid**, check for typos and extra spaces. If it still fails, your code may have been removed, so ask for a new one.

Keep your code to yourself. Anyone who has it can get in.

## For the owner

All codes live in one Vercel environment variable, `ACCESS_CODES`, as comma-separated `name:code` pairs:

```
ACCESS_CODES=mike:Xk2pQ9...,sam:9QaLm4...
```

- The **name** is just a label for you. Users never see it.
- The **code** must be at least 16 characters. Shorter codes are ignored.
- If `ACCESS_CODES` is empty or missing, nobody can get in. Locally under `pnpm dev`, an empty list turns the gate off.

### Add a person

1. Make a code:
   ```
   node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"
   ```
2. Add `name:code` to your list.
3. Save the full list to Vercel for Production and Preview. The command asks for the value, so it stays out of your shell history:
   ```
   vercel env add ACCESS_CODES --environment production,preview --no-sensitive --force
   ```
   You can also edit it in the dashboard: **Project → Settings → Environment Variables**.
4. Redeploy, because changes only apply to new deployments. In the dashboard: **Deployments → latest production → Redeploy**.
5. Send the person their code privately.

`ACCESS_CODES` is stored as a normal (not Sensitive) variable, so you can see the current list in the dashboard: **Settings → Environment Variables → ACCESS_CODES**, then reveal its value. Anyone who can open the Vercel project can see the codes. Each save replaces the whole list, so start from the current value.

### Remove a person

Delete their `name:code` pair, save the list again (step 3) and redeploy (step 4). Their saved cookie stops working on the next page load. Nobody else is affected.

### Good to know

- Preview deployments need both your Vercel login and a code.
- The code is checked on every request in `src/proxy.ts`. The logic is in `src/lib/access.ts`.
- The cookie (`fsh_access`) is encrypted with `SESSION_SECRET`. Changing that secret signs everyone out, and users have to enter their code again.
