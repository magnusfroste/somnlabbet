# Sömnlabbet – skärm, koffein och sömn

Sömnlabbet – skärm, koffein och sömn is a learning app for children on [Skolappar](https://www.skolappar.org).

## Play it

**https://somnlabbet.skolappar.org/** – free, no account, works on a tablet, a phone and a computer.
In the catalogue: https://www.skolappar.org/app/somnlabbet

> Bygg din kväll och se när du somnar: skärm, mobilen i sängen, energidryck och koffein, träning, sömncykeln, melatonin och sömnbrist – för tonåringar.

## About Skolappar

[Skolappar](https://www.skolappar.org) (formerly skolappar.com) is a free catalogue of learning apps for
children, made by parents who build apps for their own children with their AI agents. The apps are open
source: free to play, free to share and free to build on.

## Build your own

Connect your AI agent (Claude, ChatGPT, Hermes, Cursor …) to **`https://www.skolappar.org/mcp`**. It gets the
build guide, ready-made starters, Kotten the mascot and the checks, and it submits the finished app for review.

Publish the app wherever you like:

- **[Shipholm](https://shipholm.com)** is made for it – your agent publishes in one step, a push to `main` is
  the deploy, it runs in Europe and small apps are free. It also gives the app recorded Swedish voices,
  pictures in Skolappar's style and AI of its own.
- **Vercel, Netlify** or any other web host works just as well – Skolappar only needs a public https address.

## About this app

Bygg din kväll och se när du somnar: skärm, mobilen i sängen, energidryck och koffein, träning, sömncykeln, melatonin och sömnbrist – för tonåringar.

![Sömnlabbet – skärm, koffein och sömn](https://www.skolappar.org/images/2bd64b3f615a8a7891011c220c44e344.png)

**Spela:** https://somnlabbet.skolappar.org · **På Skolappar:** [skolappar.org/app/somnlabbet](https://www.skolappar.org/app/somnlabbet) · öppen källkod (MIT)

## Om appen

Sömnlabbet kopplar tonåringens egen kväll till biologin bakom sömnen. Eleven lägger in läxor, träning, gaming, serier och energidryck på en tidslinje, och en förenklad modell visar när hen somnar och hur många timmar sömn det blir. Eleven utforskar sömncykeln med djupsömn och REM-sömn och varför melatoninet gör att tonåringar ofta blir trötta senare, räknar med koffeinets halveringstid och sorterar vad sömnbrist gör med minne, humör och träning. Till sist planerar eleven en bra kväll och får poäng.

## Läroplanen

Sömnlabbet följer Lgr22 och tränar det här centrala innehållet:

- **Biologi, åk 7–9 – Kropp och hälsa:** Kroppens celler samt några organ och organsystem och deras uppbyggnad, funktion och samverkan. (BI.7-9.2.1)
- **Biologi, åk 7–9 – Kropp och hälsa:** Hur den psykiska och fysiska hälsan påverkas av levnadsförhållanden, kost, sömn, motion, stress och beroendeframkallande medel samt hur hälsoproblem kan begränsas på individ- och samhällsnivå. (BI.7-9.2.3)
- **Idrott och hälsa, åk 7–9 – Hälsa och levnadsvanor:** Planering och genomförande av olika aktiviteter utifrån hur de påverkar olika aspekter av fysisk förmåga och olika aspekter av hälsa. (IDH.7-9.3.1)
- **Idrott och hälsa, åk 7–9 – Hälsa och levnadsvanor:** Samtal om upplevelser av olika aktiviteter och värdering av hur de påverkar olika aspekter av fysisk förmåga och olika aspekter av hälsa. (IDH.7-9.3.5)

## Om Skolappar

Sömnlabbet är en av apparna på [Skolappar](https://www.skolappar.org) – enkla pedagogiska appar som föräldrar bygger för att göra lärande tillgängligt för alla barn. Apparna följer svensk läroplan (Lgr22), är gratis att använda och är öppen källkod. Sömnlabbet körs på [Shipholm](https://shipholm.com), som driftar appar på servrar i EU.

## Kör lokalt

Vanlig HTML, CSS och JavaScript utan byggsteg. Servera mappen med valfri webbserver:

```bash
python3 -m http.server 8080
```

## Stationer

1. **Kvällsmodellen** – utforska fritt, sedan 6 frågor: gissa först (tidigare/samma/senare), se ändringen i modellen och en förklaring av just det missförståndet.
2. **Sömncykeln** – schematiskt hypnogram med reglage för insomning och väckarklocka; tryck i natten var djupsömn/REM finns, räkna cykler, ställ väckarklockan. Melatoninkurva barn/tonåring.
3. **Koffeinkurvan** – välj dryck (kaffe 67 mg, energidryck 80 mg / 200 mg), tid, halveringstid 3–7 h och läggdags; räkna själv hur mycket som är kvar.
4. **Sömnbrist** – sömnskuld över en skolvecka; dra kort till Minne och skola / Humör / Träning och kropp.
5. **Planera kvällen** – 4 kvällar med fasta tider och krav; poäng för sömnens längd, insomning och att allt blir gjort (minst 80 = stjärna). Sista kvällen är en kluring.
6. **Slutquiz** – 8 frågor ur 25.

Fel svar kommer tillbaka senare i omgången (räknas inte igen). Varje station slutar med "Det här kan du nu".

## Fakta och källor

- De flesta från 13 år sover 8–10 timmar per dygn; i puberteten förskjuts dygnsrytmen ofta mot senare kvällar; undvik skärm en timme före läggdags (1177, "Barns sömn i olika åldrar").
- Koffeinets halveringstid hos vuxna 3–7 h; under 16 år högst 70 mg koffein per dag; 1,5 dl bryggkaffe ≈ 67 mg, 25 cl energidryck (32 mg/dl) ≈ 80 mg, 35,5 cl (56 mg/dl) ≈ 200 mg; ingen lag om åldersgräns, men en frivillig överenskommelse inom Svensk Dagligvaruhandel om att inte sälja energidryck till barn under 15 år (Livsmedelsverket, rapport L 2026 nr 05).
- Modellens minuter (koffein kvar / 3, skärm sista timmen +15, hård träning sista timmen +10, läxor sista timmen +10, mobilen i sängen +30, tidig läggdags före 22) är påhittade för att visa riktningen – appen säger att modellen är förenklad.

Ingen inloggning, inga personuppgifter; stjärnor och ljudval sparas bara på enheten. Kodsnutten `kotten.js` rapporterar `round_start`, `level`, `hint`, `round_done` och `sound_off`.

## Bygg en egen app

Koppla din AI-agent (Claude, ChatGPT, Cursor med flera) till `https://www.skolappar.org/mcp`. Agenten får byggguiden, färdiga startmallar, maskoten Kotten och kontrollerna, och den skickar in den färdiga appen för granskning.

Appen kan publiceras var som helst med en publik https-adress. [Shipholm](https://shipholm.com) är gjort för det: agenten publicerar i ett steg, varje push till `main` blir en ny version och appen körs i Europa.

## Licens

Koden är öppen källkod under MIT-licensen – se [LICENSE](LICENSE).

## License

MIT – free to use, share and change. See [LICENSE](LICENSE).
