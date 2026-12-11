# Configuration — vérification manuelle WhatsApp par OTP

Cette fonctionnalité est préparée sur la branche `feature/whatsapp-registration`. La migration et les Edge Functions ne sont pas encore exécutées ou déployées sur le projet Supabase.

## 1. Secrets Supabase requis

Dans Supabase > Project Settings > Edge Functions > Secrets, ajouter :

- `OTP_HASH_SECRET` : secret aléatoire d'au moins 32 caractères. Il sert à hacher les codes OTP côté serveur. Ne jamais le placer dans Vercel ou dans le code client.
- `CORIS_SUPPORT_WHATSAPP` : numéro WhatsApp officiel de CORIS au format international, chiffres uniquement, sans `+`, espace ni tiret.

Les variables standard `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont utilisées par les Edge Functions. La clé service role reste exclusivement dans l'environnement Supabase.

## 2. Déploiement à effectuer après revue

1. Exécuter une seule fois `supabase/migrations/20261211_manual_whatsapp_otp.sql` dans le SQL Editor du projet CORIS-REACTOR-DEV.
2. Déployer `request-phone-otp`.
3. Déployer `admin-phone-otp`.
4. Vérifier que la validation JWT des deux fonctions reste activée.
5. Tester avec un compte membre puis avec un compte administrateur autorisé.

## 3. Parcours prévu

- Le membre demande un code à six chiffres depuis Mon compte.
- Le code expire après 10 minutes et trois demandes maximum sont autorisées par heure.
- Le membre ouvre WhatsApp et envoie manuellement le code au support CORIS.
- L'administrateur saisit le code reçu dans Administration > Vérification WhatsApp.
- Après validation, le statut du numéro passe à `verified`.

Aucun SMS ou message WhatsApp automatique n'est envoyé. Le code n'est stocké en base que sous forme de HMAC. Cinq erreurs de saisie verrouillent le code.

## 4. État actuel

- Le code source est présent sur la branche de travail.
- Aucun SQL n'a été exécuté sur Supabase.
- Aucune Edge Function n'a été déployée.
- Aucun déploiement de production ni fusion n'a été effectué.
