import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const enPath = path.join(root, 'src/i18n/dict/en.json');
const hePath = path.join(root, 'src/i18n/dict/he.json');
const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
const he = JSON.parse(fs.readFileSync(hePath, 'utf8'));

const overrides = {
  'Langue': ['Language', 'שפה'],
  'Connexion': ['Sign in', 'התחברות'],
  'Se connecter': ['Sign in', 'התחברות'],
  "S’inscrire": ['Sign up', 'הרשמה'],
  "S’identifier": ['Sign in', 'התחברות'],
  'Créer un compte': ['Create an account', 'יצירת חשבון'],
  'Mot de passe oublié': ['Forgot password?', 'שכחת סיסמה?'],
  'Mot de passe oublié ?': ['Forgot password?', 'שכחת סיסמה?'],
  'Espace client': ['Client area', 'אזור הלקוח'],
  'Retour au site': ['Back to site', 'חזרה לאתר'],
  'Se déconnecter': ['Log out', 'התנתקות'],
  'Auditer mon site': ['Audit my site', 'בדיקת האתר שלי'],
  'Auditer un autre site': ['Audit another site', 'בדיקת אתר נוסף'],
  'Mes sites': ['My sites', 'האתרים שלי'],
  'Compte': ['Account', 'חשבון'],
  'Aide': ['Help', 'עזרה'],
  'Tarifs': ['Pricing', 'תמחור'],
  'Méthode': ['Method', 'שיטה'],
  'Fonctionnalités': ['Features', 'יכולות'],
  'Agences': ['Agencies', 'סוכנויות'],
  'Ressources': ['Resources', 'משאבים'],
  'À propos': ['About', 'אודות'],
  'Contact': ['Contact', 'יצירת קשר'],
  'Statut': ['Status', 'סטטוס'],
  'Accueil': ['Home', 'דף הבית'],
  'Légal': ['Legal', 'משפטי'],
  'Mentions légales': ['Legal notice', 'הודעות משפטיות'],
  'Confidentialité': ['Privacy', 'פרטיות'],
  'Conditions d’utilisation': ['Terms of use', 'תנאי שימוש'],
  'Conditions de vente': ['Terms of sale', 'תנאי מכירה'],
  'Sous-traitants': ['Subprocessors', 'קבלני משנה'],
  'Centre d’aide': ['Help center', 'מרכז העזרה'],
  'Nouveautés': ['What’s new', 'מה חדש'],
  'Statut du service': ['Service status', 'סטטוס השירות'],
  'Développeurs': ['Developers', 'מפתחים'],
  'Informations légales': ['Legal information', 'מידע משפטי'],
  'Ajouter à mon profil LinkedIn': ['Add to my LinkedIn profile', 'הוספה לפרופיל הל�inkedIn שלי'],
  'Calculer le vôtre →': ['Calculate yours →', 'חשבו את שלכם ←'],
  'Audité le': ['Audited on', 'נבדק ב-'],
  'Preuve citée': ['Cited evidence', 'ראיה מובאת'],
  'Priorité {rank}': ['Priority {rank}', 'עדיפות {rank}'],
  'Priorité {n}': ['Priority {n}', 'עדיפות {n}'],
  '{n} point manquant': ['{n} point missing', '{n} נקודות חסרות'],
  '{n} points': ['{n} points', '{n} נקודות'],
  '{n} point': ['{n} point', '{n} נקודה'],
  'point(s)': ['point(s)', 'נקודה/נקודות'],
  'pts': ['pts', 'נק׳'],
  'Six': ['Six', 'שש'],
  'Cinq': ['Five', 'חמש'],
  'Solide': ['Solid', 'איתן'],
  'À renforcer': ['Needs work', 'דורש חיזוק'],
  'Critique': ['Critical', 'קריטי'],
  'Gratuit': ['Free', 'חינם'],
  'Agence': ['Agency', 'סוכנות'],
  '{count} piliers, {points} points': ['{count} pillars, {points} points', '{count} עמודים, {points} נקודות'],
  '{max} pts de poids': ['{max} weight pts', 'משקל {max} נק׳'],
  ' · +{n} récupérables': [' · +{n} recoverable', ' · +{n} ניתנות לשחזור'],
  'poids {max} pts · {count} critères': ['weight {max} pts · {count} criteria', 'משקל {max} נק׳ · {count} קריטריונים'],
  'Score {score} sur 100, {band}, audité le {date}': ['Score {score} out of 100, {band}, audited on {date}', 'ציון {score} מתוך 100, {band}, נבדק ב-{date}'],
  'Audit de preuve sociale': ['Social proof audit', 'ביקורת הוכחה חברתית'],
  'Audit de preuve sociale pour SaaS': ['Social proof audit for SaaS', 'ביקורת הוכחה חברתית ל-SaaS'],
  'Rapport public': ['Public report', 'דוח ציבורי'],
  'Badge public': ['Public badge', 'תג ציבורי'],
  'Votre nom': ['Your name', 'השם שלך'],
  'Votre e-mail': ['Your email', 'האימייל שלך'],
  'Mot de passe': ['Password', 'סיסמה'],
  'Confirmez votre mot de passe': ['Confirm your password', 'אישור הסיסמה'],
  'Enregistrer': ['Save', 'שמירה'],
  'Annuler': ['Cancel', 'ביטול'],
  'Fermer': ['Close', 'סגירה'],
  'Charger plus': ['Load more', 'טעינה נוספת'],
  'Tout voir': ['See all', 'הצג הכול'],
  'Sous-total': ['Subtotal', 'סכום ביניים'],
  'Exemple de rapport': ['Sample report', 'דוח לדוגמה'],
  'Comment ça marche': ['How it works', 'איך זה עובד'],
  'Voir la méthode': ['See the method', 'לצפייה בשיטה'],
  'Commencer': ['Get started', 'להתחלה'],
  'Méthode : analyse par règles de la {grid}, sans IA.': ['Method: rules-based analysis using {grid}, without AI.', 'שיטה: ניתוח לפי כללים של {grid}, ללא AI.'],
  'Méthode : score et constats calculés par les règles de la {grid} ; l’analyse IA commente uniquement les preuves mesurées, sans modifier le score.': ['Method: score and findings computed by the rules of {grid}; the AI analysis only comments on measured evidence and does not change the score.', 'שיטה: הציון והממצאים מחושבים לפי כללי {grid}; הניתוח של ה-AI מתייחס רק לראיות שנמדדו ואינו משנה את הציון.'],
  'à': ['to', 'אל'],
  '/100 · Calculer le vôtre → »': ['/100 · Calculate yours → »', '/100 · חשבו את שלכם ← »'],
  'Siège social : 12 rue de la République, 69002 Lyon, France.': ['Registered office: 12 rue de la République, 69002 Lyon, France.', 'משרד רשום: 12 rue de la République, 69002 ליון, צרפת.'],
};

for (const [key, [e, h]] of Object.entries(overrides)) {
  en[key] = e;
  he[key] = h;
}

fs.writeFileSync(enPath, JSON.stringify(en, null, 1));
fs.writeFileSync(hePath, JSON.stringify(he, null, 1));
console.log('overrides applied', Object.keys(overrides).length, 'total keys', Object.keys(en).length);
