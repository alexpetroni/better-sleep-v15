/**
 * Default legal pages, seeded once per site database (never overwritten —
 * see `ensurePage`). The copy is an honest ro skeleton covering what the
 * platform actually does; a lawyer MUST review it before launch
 * (tracked in LAUNCH-CHECKLIST.md). No brand strings here: the pages speak
 * about "acest site" and the site name appears only in rendered context.
 */

export const PRIVACY_PAGE_SLUG = 'politica-de-confidentialitate';
export const TERMS_PAGE_SLUG = 'termeni-si-conditii';
export const COOKIE_PAGE_SLUG = 'politica-de-cookie-uri';

/**
 * Pages that must carry the trader-identification block (rendered from
 * /admin/settings by the route, NOT pasted into the markdown — pasted copies
 * would drift from the settings the footer shows).
 */
export const LEGAL_PAGE_SLUGS: readonly string[] = [
	PRIVACY_PAGE_SLUG,
	TERMS_PAGE_SLUG,
	COOKIE_PAGE_SLUG
];

export const DEFAULT_PAGES = [
	{
		id: 'seed-page-privacy',
		slug: PRIVACY_PAGE_SLUG,
		title: 'Politica de confidențialitate',
		seoDescription:
			'Ce date personale colectează acest site, în ce scop și ce drepturi ai conform GDPR.',
		bodyMd: `_Ultima actualizare: iulie 2026. Acest text este un model de lucru și trebuie revizuit de un consilier juridic înainte de lansare._

## Ce date colectăm

- **Adresa de email** — când te abonezi la newsletter sau ceri rezultatul unui chestionar pe email. Abonarea la newsletter se activează doar după confirmarea prin email (dublu opt-in).
- **Răspunsurile la chestionare** — pentru a calcula și a-ți afișa rezultatul. Ele nu sunt asociate cu emailul tău decât dacă ni-l dai explicit.
- **Conversațiile cu asistentul virtual** — mesajele din chat sunt păstrate cel mult 30 de zile, fără a fi asociate cu o identitate.

## Cookie-uri

Folosim cookie-uri strict necesare (sesiunea de chat, decizia ta de consimțământ, sesiunea de administrare). Cookie-uri de analiză sau marketing se activează numai cu acordul tău, exprimat prin bannerul de consimțământ — în lipsa acordului nu se încarcă niciun script de analiză.

## Cui transmitem date

Folosim furnizori de servicii care prelucrează date în numele nostru: serviciu de trimitere email (Resend), găzduire și stocare media. Nu vindem datele tale.

## Linkuri afiliate

Unele pagini afișează produse ale altor comercianți, marcate „Publicitate · link afiliat". Linkurile duc pe site-ul comerciantului; nu transmitem acestuia datele tale. Ce se întâmplă după ce ajungi acolo (cookie-uri, comandă, plată) este guvernat de politicile comerciantului respectiv.

## Cât timp păstrăm datele

- Abonamente la newsletter: până la dezabonare sau la cererea de ștergere.
- Rezultatele chestionarelor: până la cererea de ștergere a contului de abonat.
- Comenzile plasate pe o versiune anterioară a site-ului: conform obligațiilor legale de arhivare contabilă.
- Conversațiile de chat: maximum 30 de zile.

## Drepturile tale

Ai dreptul de acces, rectificare, ștergere, restricționare și portabilitate a datelor, precum și dreptul de a-ți retrage consimțământul oricând. Pentru newsletter, fiecare email conține un link de dezabonare. Pentru ștergerea completă a datelor, scrie-ne la adresa de contact a site-ului și vom șterge datele de abonat și vom anonimiza comenzile și rezultatele asociate.

Ai și dreptul de a depune o plângere la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal (ANSPDCP).`
	},
	{
		id: 'seed-page-terms',
		slug: TERMS_PAGE_SLUG,
		title: 'Termeni și condiții',
		seoDescription: 'Condițiile de utilizare a acestui site și a linkurilor afiliate.',
		bodyMd: `_Ultima actualizare: iulie 2026. Acest text este un model de lucru și trebuie revizuit de un consilier juridic înainte de lansare._

## Despre conținut

Conținutul acestui site (articole, chestionare, răspunsurile asistentului virtual) are caracter informativ și educațional. **Nu reprezintă sfat medical** și nu înlocuiește consultul unui medic sau al unui specialist. Pentru probleme de sănătate, adresează-te unui profesionist.

## Chestionare și asistent virtual

Rezultatele chestionarelor sunt orientative. Asistentul virtual este un sistem automat; răspunsurile lui pot fi incomplete sau inexacte și nu constituie recomandări medicale.

## Produse recomandate și linkuri afiliate

- Acest site nu vinde produse. Unele pagini afișează produse ale altor comercianți, marcate „Publicitate · link afiliat".
- Dacă cumperi printr-un astfel de link, putem primi un comision de la comerciant, fără niciun cost suplimentar pentru tine.
- Comanda, plata, livrarea, garanția și dreptul de retragere se stabilesc exclusiv între tine și comerciant, conform termenilor acestuia.
- Recomandările nu sunt sfat medical; discută cu medicul înainte de a lua suplimente.

## Proprietate intelectuală

Conținutul site-ului nu poate fi reprodus fără acord prealabil scris.

## Modificări

Putem actualiza acești termeni; versiunea curentă este întotdeauna cea publicată pe această pagină.`
	},
	{
		id: 'seed-page-cookies',
		slug: COOKIE_PAGE_SLUG,
		title: 'Politica de cookie-uri',
		seoDescription:
			'Ce cookie-uri folosește acest site, în ce scop, cât timp și cum îți poți schimba oricând decizia privind analiza.',
		bodyMd: `_Ultima actualizare: august 2026. Acest text este un model de lucru și trebuie revizuit de un consilier juridic înainte de lansare._

## Ce sunt cookie-urile

Cookie-urile sunt fișiere text de mici dimensiuni stocate de browser la cererea unui site. Acest site folosește cookie-uri strict necesare pentru funcționare (decizia ta de consimțământ, sesiunea asistentului virtual și sesiunea de administrare pentru personal).

Lista completă a cookie-urilor pe care le setăm — cu scopul și durata fiecăruia — este afișată automat în tabelul de mai jos și reflectă întotdeauna versiunea curentă a site-ului.

## Analiza de trafic

Scripturile de analiză nu se încarcă decât după acordul tău, exprimat prin bannerul de consimțământ sau prin secțiunea de preferințe de mai jos. Îți poți retrage acordul oricând din aceeași secțiune; după retragere niciun script de analiză nu se mai încarcă.

## Cum ștergi cookie-urile din browser

Poți șterge oricând cookie-urile deja stocate din setările browserului tău (Ștergere date de navigare / Clear browsing data). Blocarea cookie-urilor strict necesare poate afecta funcționarea asistentului virtual și păstrarea deciziei tale de consimțământ.`
	}
] as const;
