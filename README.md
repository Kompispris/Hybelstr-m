# Hybelstrøm

**Mac- og nettapp for enkel beregning og fakturering av strøm, nettleie og husleie.**

Versjon: **1.8.4**.

Mac-app og nettapp for strøm- og husleiefakturering.

- Last opp strøm- og nettleiefaktura, med støtte for Norgespris/tilgodebeløp.
- Totalforbruk i kWh leses fra fakturaene; hybelens forbruk oppgis manuelt.
- Velg kun strøm eller kun husleie, eller samlet/separat fakturering.
- Én PDF inneholder betalingsoversikt og originalfakturaene for strøm og nettleie.
- Betalinger, delbetalinger, leieperioder og sikkerhetskopiering.

## Kildekode

`kildekode/` inneholder React/TypeScript-kilden og nett-API-ene. `Mac/` inneholder Electron-appen. `Utvikling/` inneholder bygge- og testverktøy.

Installer nettavhengighetene fra `kildekode/` med `pnpm install --frozen-lockfile`. Bygg Mac-grensesnittet fra rotmappen med `node Utvikling/build-renderer.mjs`. Se `Utvikling/LES-MEG.md` for bygging og utgivelser.

Mac-byggeverktøyet bruker en eksisterende installert Hybelstrom.app som Electron-base. Private signeringsnøkler og runtime-hemmeligheter er ikke inkludert. Nettappen bruker Sites/Cloudflare med DB- og BUCKET-binding.

## Utgivelse

Den ferdige arm64 Mac-pakken og det signerte manifestet skal lastes opp som Release-vedlegg, ikke legges i Git-historikken. Versjon: **1.8.4**.

Kunderegistre, fakturaer, sikkerhetskopier og private nøkler er utelatt.

## Slik brukes appen

1. Legg til leietaker og avsenderopplysninger.
2. Last opp strømfaktura og nettleiefaktura for samme måned.
3. Kontroller beløp og automatisk avlest totalforbruk, og oppgi hybelens kWh.
4. Velg **Kun strøm**, **Kun husleie** eller samlet/separat fakturering.
5. Last ned én PDF med betalingsoversikten og originalfakturaene ved strømfakturering. Send filen i den kanalen du ønsker.

Hybelens strømandel beregnes som `(strøm + nettleie etter fradrag) × hybelens kWh / husets kWh`. Negative nettobeløp fra Elvia/Norgespris trekkes fra én gang.

## Plattform og data

Mac-appen bruker Electron. Brukergrensesnitt og beregninger deles med nettappen gjennom React og TypeScript. Lokale brukerdata og vedlegg lagres separat fra appen. Nettversjonen krever kontoeid datalagring og autentisering.

Ingen e-post sendes automatisk. Brukeren kontrollerer faktura og vedlegg før sending.
