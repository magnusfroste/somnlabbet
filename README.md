# Sömnlabbet – skärm, koffein och sömn (åk 7–9)

En skolapp för biologi och idrott och hälsa. Eleven bygger sin kväll på en tidslinje (läxor, träning,
gaming, serie, energidryck, mobilen i sängen) och ser i en **förenklad modell** när hen somnar och hur
länge hen sover. Sedan sömncykeln och melatoninet, koffeinets halveringstid, vad sömnbrist gör och en
sandlåda där kvällen ska planeras så att allt hinns och sömnen räcker. Ren HTML, CSS och JavaScript
utan byggsteg; `core.js` är startmallens motor (oförändrad), innehållet ligger i `app.js` och `app.css`.

## Stationer
1. **Kvällsmodellen** – utforska fritt, sedan 6 frågor: gissa först (tidigare/samma/senare), se ändringen i modellen och en förklaring av just det missförståndet.
2. **Sömncykeln** – schematiskt hypnogram med reglage för insomning och väckarklocka; tryck i natten var djupsömn/REM finns, räkna cykler, ställ väckarklockan. Melatoninkurva barn/tonåring.
3. **Koffeinkurvan** – välj dryck (kaffe 67 mg, energidryck 80 mg / 200 mg), tid, halveringstid 3–7 h och läggdags; räkna själv hur mycket som är kvar.
4. **Sömnbrist** – sömnskuld över en skolvecka; dra kort till Minne och skola / Humör / Träning och kropp.
5. **Planera kvällen** – 4 kvällar med fasta tider och krav; poäng för sömnens längd, insomning och att allt blir gjort (minst 80 = stjärna). Sista kvällen är en kluring.
6. **Slutquiz** – 8 frågor ur 25.

Fel svar kommer tillbaka senare i omgången (räknas inte igen). Varje station slutar med "Det här kan du nu".

## Lgr22
- **BI.7-9.2.3** Hur den psykiska och fysiska hälsan påverkas av levnadsförhållanden, kost, sömn, motion, stress och beroendeframkallande medel …
- **BI.7-9.2.1** Kroppens celler samt några organ och organsystem och deras uppbyggnad, funktion och samverkan.
- **IDH.7-9.3.1** Planering och genomförande av olika aktiviteter utifrån hur de påverkar olika aspekter av fysisk förmåga och hälsa.
- **IDH.7-9.3.5** Samtal om upplevelser av olika aktiviteter och värdering av hur de påverkar fysisk förmåga och hälsa.

## Fakta och källor
- De flesta från 13 år sover 8–10 timmar per dygn; i puberteten förskjuts dygnsrytmen ofta mot senare kvällar; undvik skärm en timme före läggdags (1177, "Barns sömn i olika åldrar").
- Koffeinets halveringstid hos vuxna 3–7 h; under 16 år högst 70 mg koffein per dag; 1,5 dl bryggkaffe ≈ 67 mg, 25 cl energidryck (32 mg/dl) ≈ 80 mg, 35,5 cl (56 mg/dl) ≈ 200 mg; ingen lag om åldersgräns, men en frivillig överenskommelse inom Svensk Dagligvaruhandel om att inte sälja energidryck till barn under 15 år (Livsmedelsverket, rapport L 2026 nr 05).
- Modellens minuter (koffein kvar / 3, skärm sista timmen +15, hård träning sista timmen +10, läxor sista timmen +10, mobilen i sängen +30, tidig läggdags före 22) är påhittade för att visa riktningen – appen säger att modellen är förenklad.

Ingen inloggning, inga personuppgifter; stjärnor och ljudval sparas bara på enheten. Kodsnutten `kotten.js` rapporterar `round_start`, `level`, `hint`, `round_done` och `sound_off`.
