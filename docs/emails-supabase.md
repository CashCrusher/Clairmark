# E-mails Supabase Auth — gabarits Clairmark

## Où les coller

1. Ouvrir le dashboard Supabase du projet Clairmark :
   **Authentication → Emails → Templates**
   (raccourci : `https://supabase.com/dashboard/project/beobrmddxcaefgrdndqb/auth/templates`).
2. Pour chaque gabarit ci-dessous : coller l’**Objet** dans le champ *Subject*, coller le **HTML** dans le champ *Body*, puis **Save**.
3. Vérifier au même endroit **Authentication → URL Configuration** :
   - *Site URL* : `https://clairmark-beta.vercel.app`
   - *Redirect URLs* : ajouter si absents `https://clairmark-beta.vercel.app/auth/callback` et `https://clairmark-beta.vercel.app/auth/callback**` (le `**` autorise `?next=...`).

## État actuel du projet (vérifié le 23 décembre 2026)

- `mailer_autoconfirm = true` : la confirmation d’e-mail est **désactivée**. Une inscription par e-mail ouvre donc la session immédiatement et le gabarit « Confirm signup » n’est pas envoyé. Le gabarit est prêt ci-dessous si la confirmation est activée plus tard.
- Le parcours mot de passe oublié de l’application utilise un **lien** (pas de saisie de code). Le gabarit « Reset password » doit donc rester en **version lien**.
- Les versions « code » sont fournies pour le jour où un formulaire de saisie de code serait ajouté ; sans ce formulaire, un code à 6 chiffres ne peut pas être saisi dans Clairmark aujourd’hui.
- Les liens ci-dessous pointent vers le domaine de production `https://clairmark-beta.vercel.app`. Si le domaine change, remplacer ce domaine dans les trois gabarits.

---

## 1. Confirm signup (confirmation d’inscription)

**Objet :** `Confirmez votre adresse e-mail — Clairmark`

### Version lien (recommandée)

```html
<div style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Confirmez votre adresse e-mail</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Vous venez de créer un compte Clairmark avec cette adresse. Un clic suffit pour confirmer votre e-mail et ouvrir votre espace client.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Confirmer mon adresse e-mail</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce lien est personnel et à usage unique. Si vous n’avez pas créé de compte Clairmark, ignorez cet e-mail : aucune inscription ne sera activée.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Lucas Ferreira-Costa, particulier.</p>
  </div>
</div>
```

### Version code (si la confirmation par code à 6 chiffres est activée plus tard)

**Objet :** `Votre code de confirmation — Clairmark`

```html
<div style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Votre code de confirmation</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Voici votre code de confirmation pour créer votre compte Clairmark. Saisissez-le dans le formulaire prévu à cet effet.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce code est personnel et à usage unique. Si vous n’avez pas créé de compte Clairmark, ignorez cet e-mail.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Lucas Ferreira-Costa, particulier.</p>
  </div>
</div>
```

---

## 2. Reset password (récupération de mot de passe)

**Objet :** `Réinitialisez votre mot de passe — Clairmark`

### Version lien (celle utilisée aujourd’hui par Clairmark)

```html
<div style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Réinitialisez votre mot de passe</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Vous avez demandé à choisir un nouveau mot de passe pour votre compte Clairmark. Cliquez sur le bouton ci-dessous pour ouvrir la page de nouveau mot de passe.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/mot-de-passe/nouveau" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Choisir un nouveau mot de passe</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce lien est personnel, expire rapidement et ne peut servir qu’une fois. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Lucas Ferreira-Costa, particulier.</p>
  </div>
</div>
```

### Version code (ne pas utiliser sans formulaire de saisie du code)

**Objet :** `Votre code de réinitialisation — Clairmark`

```html
<div style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Votre code de réinitialisation</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Vous avez demandé à choisir un nouveau mot de passe pour votre compte Clairmark. Voici votre code à usage unique.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce code expire rapidement. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Lucas Ferreira-Costa, particulier.</p>
  </div>
</div>
```

---

## 3. Change email address (changement d’adresse)

**Objet :** `Confirmez votre nouvelle adresse e-mail — Clairmark`

### Version lien (recommandée)

```html
<div style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Confirmez votre nouvelle adresse e-mail</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Une demande de changement d’adresse e-mail a été faite pour votre compte Clairmark, au profit de <strong>{{ .NewEmail }}</strong>. Confirmez ce changement avec le bouton ci-dessous.</p>
    <p style="margin:22px 0;text-align:center;">
      <a href="https://clairmark-beta.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email_change&next=/app" style="display:inline-block;background:#0E6B5C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:10px;">Confirmer le changement d’adresse</a>
    </p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail et écrivez-nous à fcostalulu@gmail.com : l’adresse actuelle reste inchangée.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Lucas Ferreira-Costa, particulier.</p>
  </div>
</div>
```

### Version code (ne pas utiliser sans formulaire de saisie du code)

**Objet :** `Votre code de changement d’adresse — Clairmark`

```html
<div style="background:#F6FBFA;padding:32px 16px;font-family:Inter,Arial,Helvetica,sans-serif;color:#12312C;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8E8E4;border-radius:16px;padding:28px;">
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#12312C;">Clairmark</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#12312C;">Votre code de changement d’adresse</h1>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Une demande de changement d’adresse e-mail a été faite pour votre compte Clairmark, au profit de <strong>{{ .NewEmail }}</strong>. Voici votre code de confirmation.</p>
    <p style="margin:22px 0;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.25em;color:#12312C;">{{ .Token }}</p>
    <p style="margin:0 0 14px;font-size:13px;line-height:1.6;color:#4C6560;">Ce code expire rapidement. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail et écrivez-nous à fcostalulu@gmail.com.</p>
    <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#4C6560;">Une question ? Écrivez à <a href="mailto:fcostalulu@gmail.com" style="color:#0E6B5C;">fcostalulu@gmail.com</a>.</p>
    <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #D8E8E4;font-size:12px;line-height:1.6;color:#607A75;">Clairmark, service édité en France par Lucas Ferreira-Costa, particulier.</p>
  </div>
</div>
```
