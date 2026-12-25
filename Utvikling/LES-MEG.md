# Mac-utgivelser

Arbeidskoden ligger i `../Mac`. Nettprosjektet ligger i `../kildekode`.

1. Oppdater versjonen i `Mac/package.json` og gjør endringene.
2. Fra Hybelstrom-mappen: kjør `node Utvikling/build-renderer.mjs`, deretter `node Utvikling/build-mac.cjs` med Node i PATH. Nettprosjektets avhengigheter må være installert. Renderer, beregninger og PDF bygges fra den delte TypeScript-kilden i `kildekode`. Verktøyet bruker den installerte Electron-bundlen som base og erstatter appkoden. Ved endring av Electron-versjon trengs en ny basebundle.
3. Kjør `node Utvikling/sign-release.cjs`. Det lager et signert manifest med Ed25519-signatur for versjon, arkitektur, størrelse og SHA-256.
4. Kjør `node --test Utvikling/test-updater.cjs`. For faktisk utpakking/appkontroll kan samme test kjøres av den bygde Electron-binæren med `ELECTRON_RUN_AS_NODE=1 HYBELSTROM_PREPARE_TEST=1`.
5. Publiser med `node Utvikling/upload-release.cjs`. Gi kortvarig Sites-token og gjeldende opplastingsnøkkel som ett JSON-objekt på skjult stdin: `serviceToken` og `uploadKey`. Ikke lagre disse verdiene i kildekoden eller kommandolinjen.

Behold `signering/private.pem` privat. Den tilsvarende offentlige nøkkelen ligger i Mac/updater.cjs og nettstedets publiserings-API. Oppdatereren avviser pakker fra andre nøkler.

`install-bootstrap.cjs` brukes av utvikleren til første lokal oppgradering. Den kontrollerer den signerte pakken, tar datasikkerhetskopi, avslutter kun prosessen som er bekreftet som installert Hybelstrom, og bruker samme installasjonshjelper som oppdatereren. Normale brukere oppdaterer fra appen.

Funksjonstester: `node --test Utvikling/test-management.cjs`. Skjematester: installer avhengighetene i `Utvikling/qa`, kjør `node Utvikling/build-ui-test.mjs` og `node Utvikling/test-ui.cjs`. Disse bruker isolerte testdata og styrer ikke brukerens skjerm. Nettprosjektet kontrolleres med TypeScript og Sites-byggeverktøyet før publisering.

`node Utvikling/test-web-backups.mjs` kontrollerer de faktiske nettrutene mot en isolert SQLite-database: første/daglig/manuell kopi, revisjonskonflikter, kontoisolasjon, innlogging, Origin og gjenoppretting. Krever Node med innebygd SQLite.

Etter `build-ui-test.mjs` kontrollerer `node Utvikling/test-live.cjs` Live-visningen med isolerte sensormålinger: oppsett, polling, graf, frakobling og ny tilkobling, pause i skjulte faner og opprydding ved navigasjon.

Leverandørfakturaer 1.8.0: `test-supplier-bills.cjs`, `test-bill-api.mjs`, `test-bill-pdf.mjs` og `test-invoice-packet.mjs` kontrollerer beregning, vedlegg, PDF-lesing og samlet PDF. Sistnevnte lager et fiktivt eksempel i Testdata for renderkontroll. Opplastinger ligger separat fra appen i Documents/Hybelstrom/Leverandorfakturaer; sikkerhetskopier denne mappen sammen med JSON-data ved flytting til en annen Mac.

`node Utvikling/test-kwh-form.cjs` (etter build-ui-test.mjs) kontrollerer automatisk kWh-utfylling, mest presise verdi, manuell korrigering, gjenbruk av forslag og konflikt mellom leverandørfakturaer.

Fakturavalg 1.8.4 testes i test-management.cjs og test-ui.cjs: kun strøm, kun husleie uten måling, begge rekkefølger og vern mot dobbeltfakturering. test-invoice-packet.mjs bekrefter tre sider med strømvedlegg og én side for husleie.
