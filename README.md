# Open String

A mobile-first guitar studio for iPhone. Capo and chord wheels, alternative tunings, a YIN tuner, and song transposition — built to live on the Home Screen.

## Run

```bash
npm install
npm test
npm run dev
```

Open the local URL in Safari, then Share → Add to Home Screen. The app uses the safe areas around the Dynamic Island and the home indicator.

## Spotify

Song search and pasted chord sheets work with no account. To browse what you're playing:

1. Create an app in the [Spotify developer dashboard](https://developer.spotify.com/dashboard).
2. Add the Redirect URI shown in Open String (your site origin plus `/`).
3. Paste the Client ID into Connect Spotify. The login uses PKCE in the browser. There is no client secret.

Pasted Spotify track links are resolved through `/api/spotify-oembed`, which calls Spotify's public oEmbed endpoint.

## Checks

```bash
npm test
npm run typecheck
npm run build
```
