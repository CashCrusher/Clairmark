# E-mails Supabase Auth — modèles Clairmark

## Où les coller

1. Ouvrir le tableau de bord Supabase du projet Clairmark :
   **Authentication → Emails → Templates**
   (raccourci : `https://supabase.com/dashboard/project/beobrmddxcaefgrdndqb/auth/templates`).
2. Pour chaque modèle ci-dessous : coller l’**Objet** dans le champ *Subject*, coller le **HTML** dans le champ *Body*, puis **Save**.
3. Vérifier au même endroit **Authentication → URL Configuration** :
   - *Site URL* : `https://clairmark-beta.vercel.app`
   - *Redirect URLs* : ajouter si absents `https://clairmark-beta.vercel.app/auth/callback` et `https://clairmark-beta.vercel.app/auth/callback**` (le `**` autorise `?next=...`).

## Langue des e-mails

Le site est servi en **anglais par défaut** (`/`), en français (`/fr/...`) et en hébreu (`/he/...`). Supabase Auth n’envoie qu’**un seul modèle par type** : les versions **English** ci-dessous sont la référence par défaut ; les versions **Français** et **עברית** (RTL) sont fournies plus bas pour être collées à la place, ou copiées dans des modèles personnalisés si plusieurs langues doivent être envoyées.

## État actuel du projet (vérifié le 23 décembre 2026)

- `mailer_autoconfirm = true` : la confirmation d’e-mail est **désactivée**. Une inscription par e-mail ouvre donc la session immédiatement et le modèle « Confirm signup » n’est pas envoyé. Le modèle est prêt ci-dessous si la confirmation est activée plus tard.
- Le parcours mot de passe oublié de l’application utilise un **lien** (pas de saisie de code). Le modèle « Reset password » doit donc rester en **version lien**.
- Les versions « code » sont fournies pour le jour où un formulaire de saisie de code serait ajouté ; sans ce formulaire, un code à 6 chiffres ne peut pas être saisi dans Clairmark aujourd’hui.
- Les liens pointent vers le domaine de production `https://clairmark-beta.vercel.app`. Si le domaine change, remplacer ce domaine dans les modèles.
- Adresse de contact et éditeur : **Paul Dumas**, `fcostalulu@gmail.com`. Si le nom ou le statut de l’éditeur change, mettre à jour le pied de page des modèles.

---

## 1. Confirm signup (confirmation d’inscription)

### English (default)

**Objet :** `Confirm your email address — Clairmark`

#### Version lien

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Confirm your email address</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">You have just created a Clairmark account with this address. One click is enough to confirm your email and open your account area.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Confirm my email address</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">This link is personal and valid once. If you did not create a Clairmark account, ignore this email: no account will be activated.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Questions? Write to <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, a service published in France by Paul Dumas, sole trader.</p>
  </div>
</div>
```

### Français

**Objet :** `Confirmez votre adresse e-mail — Clairmark`

#### Version lien

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Confirmez votre adresse e-mail</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Vous venez de créer un compte Clairmark avec cette adresse. Un clic suffit pour confirmer votre e-mail et ouvrir votre espace client.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Confirmer mon adresse e-mail</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce lien est personnel et à usage unique. Si vous n’avez pas créé de compte Clairmark, ignorez cet e-mail : aucune inscription ne sera activée.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Paul Dumas, entrepreneur individuel.</p>
  </div>
</div>
```

### עברית

**Objet :** `אשרו את כתובת האימייל שלכם — Clairmark`

#### Version lien

```html
<div dir="rtl" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:right;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">אשרו את כתובת האימייל שלכם</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">שלום,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">זה עתה יצרתם חשבון Clairmark עם כתובת זו. קליק אחד מספיק כדי לאשר את האימייל ולפתוח את אזור החשבון שלכם.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">אישור כתובת האימייל</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">הקישור הזה אישי ותקף לשימוש חד-פעמי. אם לא יצרתם חשבון Clairmark, התעלמו מהאימייל: לא יופעל שום חשבון.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">שאלות? כתבו אל <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, שירות שמופעל בצרפת על ידי Paul Dumas, עוסק יחיד.</p>
  </div>
</div>
```

### Versions code (ne pas utiliser sans formulaire de saisie du code)

**English (default) — Objet :** `Your confirmation code — Clairmark`

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Your confirmation code</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Here is your confirmation code to create your Clairmark account. Enter it in the form provided for this purpose.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">This code is personal and valid once. If you did not create a Clairmark account, ignore this email.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Questions? Write to <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, a service published in France by Paul Dumas, sole trader.</p>
  </div>
</div>
```

**Français — Objet :** `Votre code de confirmation — Clairmark`

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Votre code de confirmation</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Voici votre code de confirmation pour créer votre compte Clairmark. Saisissez-le dans le formulaire prévu à cet effet.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce code est personnel et à usage unique. Si vous n’avez pas créé de compte Clairmark, ignorez cet e-mail.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Paul Dumas, entrepreneur individuel.</p>
  </div>
</div>
```

**עברית — Objet :** `קוד האימות שלכם — Clairmark`

```html
<div dir="rtl" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:right;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">קוד האימות שלכם</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">שלום,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">להלן קוד האימות ליצירת חשבון Clairmark. יש להזין אותו בטופס המיועד לכך.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">הקוד הזה אישי ותקף לשימוש חד-פעמי. אם לא יצרתם חשבון Clairmark, התעלמו מהאימייל.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">שאלות? כתבו אל <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, שירות שמופעל בצרפת על ידי Paul Dumas, עוסק יחיד.</p>
  </div>
</div>
```

---

## 2. Reset password (récupération de mot de passe)

### English (default)

**Objet :** `Reset your password — Clairmark`

#### Version lien

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Reset your password</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">You have asked to choose a new password for your Clairmark account. Click the button below to open the new password page.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/mot-de-passe/nouveau" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Choose a new password</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">This link is personal and valid once. If you did not ask for a new password, ignore this email: your current password remains unchanged.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Questions? Write to <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, a service published in France by Paul Dumas, sole trader.</p>
  </div>
</div>
```

### Français

**Objet :** `Réinitialisez votre mot de passe — Clairmark`

#### Version lien (celle utilisée aujourd’hui par Clairmark)

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Réinitialisez votre mot de passe</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Vous avez demandé à choisir un nouveau mot de passe pour votre compte Clairmark. Cliquez sur le bouton ci-dessous pour ouvrir la page de nouveau mot de passe.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/mot-de-passe/nouveau" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Choisir un nouveau mot de passe</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce lien est personnel et à usage unique. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe actuel reste inchangé.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Paul Dumas, entrepreneur individuel.</p>
  </div>
</div>
```

### עברית

**Objet :** `איפוס הסיסמה שלכם — Clairmark`

#### Version lien

```html
<div dir="rtl" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:right;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">איפוס הסיסמה שלכם</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">שלום,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">ביקשתם לבחור סיסמה חדשה לחשבון Clairmark שלכם. לחצו על הכפתור למטה כדי לפתוח את עמוד הסיסמה החדשה.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/mot-de-passe/nouveau" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">בחירת סיסמה חדשה</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">הקישור הזה אישי ותקף לשימוש חד-פעמי. אם לא ביקשתם סיסמה חדשה, התעלמו מהאימייל: הסיסמה הנוכחית נשארת ללא שינוי.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">שאלות? כתבו אל <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, שירות שמופעל בצרפת על ידי Paul Dumas, עוסק יחיד.</p>
  </div>
</div>
```

### Versions code (ne pas utiliser sans formulaire de saisie du code)

**English (default) — Objet :** `Your password reset code — Clairmark`

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Your password reset code</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Here is your code to choose a new password for your Clairmark account. Enter it in the form provided for this purpose.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">This code is personal and valid once. If you did not ask for a new password, ignore this email.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Questions? Write to <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, a service published in France by Paul Dumas, sole trader.</p>
  </div>
</div>
```

**Français — Objet :** `Votre code de réinitialisation — Clairmark`

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Votre code de réinitialisation</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Voici votre code pour choisir un nouveau mot de passe pour votre compte Clairmark. Saisissez-le dans le formulaire prévu à cet effet.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce code est personnel et à usage unique. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Paul Dumas, entrepreneur individuel.</p>
  </div>
</div>
```

**עברית — Objet :** `קוד איפוס הסיסמה שלכם — Clairmark`

```html
<div dir="rtl" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:right;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">קוד איפוס הסיסמה שלכם</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">שלום,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">להלן הקוד לבחירת סיסמה חדשה לחשבון Clairmark שלכם. יש להזין אותו בטופס המיועד לכך.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">הקוד הזה אישי ותקף לשימוש חד-פעמי. אם לא ביקשתם סיסמה חדשה, התעלמו מהאימייל.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">שאלות? כתבו אל <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, שירות שמופעל בצרפת על ידי Paul Dumas, עוסק יחיד.</p>
  </div>
</div>
```

---

## 3. Change email (changement d’adresse e-mail)

### English (default)

**Objet :** `Confirm your new email address — Clairmark`

#### Version lien

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Confirm your new email address</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">A request to change the email address of your Clairmark account has been made, to <strong>{{ .NewEmail }}</strong>. Confirm this change with the button below.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email_change&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Confirm the email change</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">If you did not make this request, ignore this email and write to fcostalulu@gmail.com: your current address remains unchanged.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Questions? Write to <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, a service published in France by Paul Dumas, sole trader.</p>
  </div>
</div>
```

### Français

**Objet :** `Confirmez votre nouvelle adresse e-mail — Clairmark`

#### Version lien

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Confirmez votre nouvelle adresse e-mail</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Une demande de changement d’adresse e-mail a été faite pour votre compte Clairmark, au profit de <strong>{{ .NewEmail }}</strong>. Confirmez ce changement avec le bouton ci-dessous.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email_change&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Confirmer le changement d’adresse</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail et écrivez-nous à fcostalulu@gmail.com : l’adresse actuelle reste inchangée.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Paul Dumas, entrepreneur individuel.</p>
  </div>
</div>
```

### עברית

**Objet :** `אשרו את כתובת האימייל החדשה שלכם — Clairmark`

#### Version lien

```html
<div dir="rtl" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:right;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">אשרו את כתובת האימייל החדשה שלכם</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">שלום,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">התקבלה בקשה לשינוי כתובת האימייל של חשבון Clairmark שלכם אל <strong>{{ .NewEmail }}</strong>. אשרו את השינוי באמצעות הכפתור למטה.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email_change&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">אישור שינוי כתובת האימייל</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">אם לא ביקשתם שינוי זה, התעלמו מהאימייל וכתבו אל fcostalulu@gmail.com: הכתובת הנוכחית נשארת ללא שינוי.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">שאלות? כתבו אל <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, שירות שמופעל בצרפת על ידי Paul Dumas, עוסק יחיד.</p>
  </div>
</div>
```

### Versions code (ne pas utiliser sans formulaire de saisie du code)

**English (default) — Objet :** `Your email change code — Clairmark`

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Your email change code</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hello,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">A request to change the email address of your Clairmark account has been made, to <strong>{{ .NewEmail }}</strong>. Here is your confirmation code.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">This code expires quickly. If you did not make this request, ignore this email and write to fcostalulu@gmail.com.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Questions? Write to <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, a service published in France by Paul Dumas, sole trader.</p>
  </div>
</div>
```

**Français — Objet :** `Votre code de changement d’adresse — Clairmark`

```html
<div dir="ltr" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:ltr;text-align:left;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:left;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Votre code de changement d’adresse</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Une demande de changement d’adresse e-mail a été faite pour votre compte Clairmark, au profit de <strong>{{ .NewEmail }}</strong>. Voici votre code de confirmation.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce code expire rapidement. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail et écrivez-nous à fcostalulu@gmail.com.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Paul Dumas, entrepreneur individuel.</p>
  </div>
</div>
```

**עברית — Objet :** `קוד שינוי כתובת האימייל שלכם — Clairmark`

```html
<div dir="rtl" style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;text-align:right;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">קוד שינוי כתובת האימייל שלכם</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">שלום,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">התקבלה בקשה לשינוי כתובת האימייל של חשבון Clairmark שלכם אל <strong>{{ .NewEmail }}</strong>. להלן קוד האימות שלכם.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;direction:ltr;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">הקוד פג בקרוב. אם לא ביקשתם שינוי זה, התעלמו מהאימייל וכתבו אל fcostalulu@gmail.com.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">שאלות? כתבו אל <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, שירות שמופעל בצרפת על ידי Paul Dumas, עוסק יחיד.</p>
  </div>
</div>
```

---

## Modèles à recoller côté Lulu

- Authentication → Emails → Templates : coller les versions anglaises par défaut ci-dessus (ou la langue voulue), puis vérifier « Confirm signup », « Reset password » et « Change email ».
- Si le domaine change, remplacer `https://clairmark-beta.vercel.app` dans les liens.
- Vérifier Authentication → URL Configuration (Site URL et Redirect URLs).
