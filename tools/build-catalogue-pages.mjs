// Builds one real HTML page per product and per range, plus sitemap.xml, from catalogue-data.js.
// Run after any change to the catalogue:  node tools/build-catalogue-pages.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://eoslab.in';
const window = {};
vm.runInNewContext(readFileSync(ROOT + 'catalogue-data.js', 'utf8'), { window });
const { EOS_CATALOGUE: products, EOS_FAMILIES, EOS_CATLABEL, EOS_URL, EOS_ALIASES } = window;
const families = EOS_FAMILIES.filter(f => products.some(p => p.familySlug === f.slug));

const CATEGORIES = {
  rtu: { meta: 'Ready-to-use culture media made in India: agar plates, multi-plate sets, blood culture bottles, broths, slants and transport swabs. Request a quote.', title: 'Ready-to-Use Culture Media: Plates, Tubes & Slants', intro: 'Prepared culture media supplied ready to use, so your laboratory does not need to weigh, sterilise and pour its own. The range covers agar plates, multi-plate sets, blood culture bottles, broths, slants, transport swabs and TB media.' },
  dcm: { meta: 'Dehydrated culture media powders in 100 g and 500 g packs: nutrient, MacConkey, Sabouraud, XLD, TCBS and more. Made in India. Request a quote.', title: 'Dehydrated Culture Media (Powder)', intro: 'Powdered culture media for laboratories that prepare their own plates, tubes and broths. The range covers general purpose, selective, differential, enrichment, assay and transport formulations in 100 g and 500 g packs.' },
  ast: { meta: 'Antibiotic and antifungal susceptibility discs for Kirby-Bauer disc diffusion, listed by drug class and disc content. Made in India. Request a quote.', title: 'Antibiotic & Antifungal Susceptibility Discs', intro: 'Single-agent and combination discs for disc diffusion (Kirby-Bauer) susceptibility testing, listed by drug class with the disc content for each reference.' }
};
const FAMILY_INTRO = {
  'rtu-agar-plates': 'Prepared agar plates for isolating, counting and identifying bacteria, including blood, MacConkey, nutrient, Mueller-Hinton and plate count agars.',
  'rtu-multiplate': 'Sets that combine two or more media, such as blood, MacConkey, chocolate and nutrient agar, for culturing one specimen on several media at once.',
  'rtu-urine': 'CLED agar for urine culture. It supports common urinary pathogens and limits the swarming of Proteus.',
  'rtu-fungal': 'Sabouraud and potato dextrose agars, with and without chloramphenicol, for growing yeasts and moulds.',
  'rtu-blood-culture': 'Blood culture broths and biphasic systems for adult and paediatric use, together with thioglycollate media for sterility testing.',
  'rtu-broths': 'Liquid media, buffers and sterile saline supplied ready to use for enrichment, dilution and biochemical tests.',
  'rtu-slants': 'Agar slants and butts in tubes for biochemical identification, motility testing and keeping stock cultures.',
  'rtu-transport': 'Transport swabs with Amies, Stuart and Cary Blair media, and a viral transport medium kit, for moving specimens to the laboratory.',
  'rtu-tb': 'Lowenstein-Jensen slopes for growing mycobacteria, including slopes with Gruft supplement and with anti-TB drugs.',
  'dcm-general': 'Dehydrated media for routine growth, plate counts and maintenance of a wide range of bacteria, yeasts and moulds.',
  'dcm-bases': 'Agar and broth bases and ingredients to be completed with blood, supplements or other additions.',
  'dcm-broths': 'Dehydrated liquid media for growth, enrichment, fermentation and biochemical testing.',
  'dcm-selective': 'Dehydrated media that suppress unwanted organisms so that target bacteria can be isolated, including MacConkey, XLD, TCBS and mannitol salt agars.',
  'dcm-enrichment': 'Broths that raise the number of target organisms before plating, including selenite, Rappaport-Vassiliadis and buffered peptone water.',
  'dcm-differential': 'Media that show biochemical reactions, such as sugar fermentation, citrate use, urease and hydrogen sulphide production, to help identify isolates.',
  'dcm-assay': 'Numbered antibiotic assay media for microbiological assay of antibiotics.',
  'dcm-transport': 'Dehydrated transport media that keep organisms viable without encouraging them to multiply.',
  'dcm-supplements': 'Additions used to complete culture media bases.',
  'ast-penicillins': 'Penicillin discs, including combinations with beta-lactamase inhibitors, for disc diffusion testing.',
  'ast-cephalosporins': 'Cephalosporin discs from first generation to newer agents, with clavulanic acid and cloxacillin combinations used in resistance detection.',
  'ast-carbapenems': 'Carbapenem discs, including combinations with EDTA, phenylboronic acid and cloxacillin used to study carbapenem resistance.',
  'ast-aminoglycosides': 'Aminoglycoside and related discs, including high-content gentamicin for enterococci.',
  'ast-quinolones': 'Quinolone and fluoroquinolone discs for disc diffusion testing.',
  'ast-macrolides': 'Macrolide and lincosamide discs, including the erythromycin and clindamycin pair used in the D-test.',
  'ast-antifungal': 'Antifungal discs for disc diffusion testing of yeasts and moulds.',
  'ast-other': 'Glycopeptide, tetracycline, polymyxin, oxazolidinone and other discs, with oxidase and optochin identification discs.'
};

// General microbiology use of each medium. First match wins. Have a microbiologist review any change.
const USES = [
  [/blood agar.*macconkey|chocolate agar\s*\/|nutrient \/ macconkey/i, 'It combines more than one medium in a set, so a single specimen can be cultured on general, enriched and selective media at the same time.'],
  [/hartley/i, 'Hartley broth is a nutritious digest broth used for growing bacteria from blood and other specimens.'],
  [/macconkey sorbitol/i, 'Sorbitol MacConkey agar is used to detect E. coli O157, which usually does not ferment sorbitol and forms colourless colonies.'],
  [/macconkey agar/i, 'MacConkey agar is a selective and differential medium for Gram-negative enteric bacteria. Lactose fermenters are distinguished from non-fermenters by colony colour.'],
  [/macconkey broth/i, 'MacConkey broth is used for the presumptive detection of coliforms in water, milk and food through lactose fermentation.'],
  [/mannitol salt/i, 'Mannitol salt medium uses a high salt concentration to select for staphylococci. Staphylococcus aureus usually ferments mannitol and turns the medium yellow.'],
  [/mueller[- ]hinton agar.*glucose/i, 'Mueller-Hinton agar with 2% glucose is used for disc diffusion testing of yeasts such as Candida.'],
  [/mueller[- ]hinton agar.*blood/i, 'Mueller-Hinton agar with 5% sheep blood is used for susceptibility testing of fastidious bacteria such as streptococci.'],
  [/mueller[- ]hinton agar/i, 'Mueller-Hinton agar is the standard medium for disc diffusion antibiotic susceptibility testing.'],
  [/mueller[- ]hinton broth/i, 'Mueller-Hinton broth is used for broth dilution susceptibility testing and for preparing inocula.'],
  [/xylose lysine deoxycholate/i, 'XLD agar is a selective medium for isolating Salmonella and Shigella from faeces, food and other samples.'],
  [/salmonella[- ]shigella/i, 'Salmonella Shigella medium is selective for Salmonella and some Shigella species from faeces, food and other samples.'],
  [/deoxycholate citrate/i, 'Deoxycholate citrate agar is a selective medium for isolating Salmonella and Shigella.'],
  [/t ?c ?b ?s /i, 'TCBS medium is selective for Vibrio species, including Vibrio cholerae and Vibrio parahaemolyticus.'],
  [/triple sugar iron/i, 'Triple sugar iron agar helps identify Gram-negative enteric bacteria by sugar fermentation, gas and hydrogen sulphide production.'],
  [/kligler/i, 'Kligler iron agar helps identify enteric bacteria by glucose and lactose fermentation and hydrogen sulphide production.'],
  [/lysine iron/i, 'Lysine iron agar detects lysine decarboxylation and hydrogen sulphide production, which helps identify Salmonella and other enteric bacteria.'],
  [/simmons? citrate|^citrate agar/i, 'Citrate medium tests whether an organism can use citrate as its only carbon source, which helps separate enteric bacteria.'],
  [/^SIM /i, 'SIM medium shows sulphide production, indole formation and motility in one tube.'],
  [/^(?!.*phenol red).*(MIU|motility)/i, 'It is a semi-solid medium for observing bacterial motility, which shows as growth spreading away from the stab line.'],
  [/^urea/i, 'Urea medium detects urease activity, for example in Proteus species, through a colour change.'],
  [/eosin methylene blue|\bEMB\b/i, 'EMB medium differentiates Gram-negative enteric bacteria by lactose fermentation. E. coli typically gives colonies with a green metallic sheen on the agar.'],
  [/endo agar/i, 'Endo agar is used to detect coliforms and other enteric bacteria by lactose fermentation.'],
  [/violet red bile glucose/i, 'VRBG agar is used to detect and count Enterobacteriaceae in food and other samples.'],
  [/violet red bile/i, 'Violet red bile medium is used to detect and count coliforms in food, dairy and water samples.'],
  [/brilliant green bile broth/i, 'Brilliant green bile broth is used to confirm coliforms in water, food and dairy samples.'],
  [/lauryl sulphate/i, 'Lauryl sulphate medium is used for detecting coliforms in water, food and dairy samples.'],
  [/baird parker/i, 'Baird Parker agar is used to isolate and count coagulase-positive staphylococci in food and other samples.'],
  [/C\.?L\.?E\.?D/i, 'CLED agar is used for urine culture. Its low electrolyte content limits the swarming of Proteus while lactose fermenters can be recognised.'],
  [/chocolate agar/i, 'Chocolate agar is an enriched medium used to grow fastidious bacteria such as Haemophilus and Neisseria.'],
  [/anaerobic blood agar/i, 'It is an enriched blood medium for growing anaerobic bacteria.'],
  [/tellurite|hoyle/i, 'Tellurite medium is used for the selective isolation of Corynebacterium diphtheriae.'],
  [/blood agar|columbia/i, 'It is a rich medium for growing a wide range of bacteria, including fastidious organisms. With added blood it shows haemolysis.'],
  [/nutrient (agar|broth)/i, 'Nutrient medium is a general purpose medium for growing non-fastidious bacteria and maintaining cultures.'],
  [/plate count agar/i, 'Plate count agar is used to count viable bacteria in food, dairy, water and other samples.'],
  [/r-?2a/i, 'R2A medium is a low-nutrient medium for counting bacteria in treated drinking water and purified water.'],
  [/sabouraud/i, 'Sabouraud medium is used to grow yeasts, moulds and dermatophytes. Versions with chloramphenicol also suppress bacteria.'],
  [/potato dextrose/i, 'Potato dextrose medium is used to grow and count yeasts and moulds.'],
  [/mycobio/i, 'It is a selective agar for isolating pathogenic fungi, especially dermatophytes, from contaminated specimens.'],
  [/lecithin|polysorbate|tween/i, 'Lecithin and polysorbate are included to neutralise residues of common disinfectants and preservatives, as needed in surface and hygiene monitoring.'],
  [/^(?!anaerobic).*(soya?bean casein digest|tryptic soya?|tryptone soya (agar|broth))/i, 'This casein and soya medium is a general purpose medium for aerobic bacteria and fungi. It is widely used in clinical work, sterility testing and environmental monitoring.'],
  [/\bBHI\b|brain heart/i, 'Brain heart infusion is a nutritious medium for growing fastidious bacteria, yeasts and moulds.'],
  [/thioglycoll?ate/i, 'Thioglycollate medium supports both aerobic and anaerobic bacteria and is widely used for sterility testing.'],
  [/lowenstein|^LJ /i, 'Lowenstein-Jensen medium is an egg-based medium for growing Mycobacterium tuberculosis and other mycobacteria.'],
  [/selenite/i, 'Selenite broth is used for selective enrichment of Salmonella from faeces, food and other samples.'],
  [/rappaport/i, 'Rappaport-Vassiliadis medium is used for selective enrichment of Salmonella from food and other samples.'],
  [/tetrathionate/i, 'Tetrathionate broth is used for selective enrichment of Salmonella.'],
  [/buffered peptone water/i, 'Buffered peptone water is used for pre-enrichment of Salmonella and for diluting food samples.'],
  [/alkaline (saline )?peptone/i, 'Alkaline peptone water is used to enrich Vibrio species before plating.'],
  [/^peptone water/i, 'Peptone water is a simple growth medium that is also used for the indole test.'],
  [/bile esculin(?!.*w\/o esculin)/i, 'Bile esculin medium is used to identify enterococci and group D streptococci, which hydrolyse esculin in the presence of bile.'],
  [/de-man rogosa/i, 'MRS medium is used for growing and counting lactobacilli and other lactic acid bacteria.'],
  [/luria bertani/i, 'LB medium is a nutrient-rich medium widely used for growing E. coli in molecular biology.'],
  [/cooked m/i, 'Cooked meat medium is used for growing and maintaining anaerobic bacteria, particularly clostridia.'],
  [/R\.C\.M/i, 'Reinforced clostridial medium is used for growing clostridia and other anaerobes.'],
  [/tryptose sulphite/i, 'TSC agar is used for counting Clostridium perfringens in food and other samples.'],
  [/thayer martin/i, 'Thayer Martin medium is used for isolating Neisseria gonorrhoeae and Neisseria meningitidis.'],
  [/MR-?\s?VP|voges/i, 'It is used for the methyl red and Voges-Proskauer tests, which help separate enteric bacteria.'],
  [/nitrate/i, 'It is used to test whether bacteria can reduce nitrate.'],
  [/antibiotic assay/i, 'It is one of the numbered media used in the microbiological assay of antibiotics.'],
  [/(amies|stuart).*(swab|medium)|swabs.*(amies|stuart)|stuart transport/i, 'It keeps bacteria viable during transport to the laboratory without encouraging them to multiply.'],
  [/cary blair/i, 'Cary Blair medium is used to transport faecal specimens for the culture of enteric pathogens.'],
  [/vtm/i, 'Viral transport medium keeps viral specimens stable on the way to the laboratory for testing.'],
  [/yeast (extract )?peptone dextrose/i, 'YPD medium is a rich medium for growing yeasts, including Saccharomyces cerevisiae.'],
  [/czapek/i, 'Czapek medium is used for growing and studying moulds and other fungi that can use nitrate as a nitrogen source.'],
  [/phosphate buffer|sterile saline/i, 'It is used for diluting samples and preparing suspensions.']
];
const DRUG_CLASS = {
  'ast-penicillins': 'a penicillin-class disc', 'ast-cephalosporins': 'a cephalosporin disc', 'ast-carbapenems': 'a carbapenem-class disc',
  'ast-aminoglycosides': 'an aminoglycoside-group disc', 'ast-quinolones': 'a quinolone-class disc', 'ast-macrolides': 'a macrolide and lincosamide group disc',
  'ast-antifungal': 'an antifungal disc', 'ast-other': 'an antimicrobial disc'
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// "Blood Agar w / Sheep Blood" reads "Blood Agar with Sheep Blood"
const clean = n => n.replace(/\bw\s*\/\s*o\b/gi, 'without').replace(/\bw\s*\/\s*/gi, 'with ').replace(/\s*-\s*for\b/gi, ' for').replace(/\bfor\s*-\s*/gi, 'for ')
  .replace(/STERILITY TEST MEDIA/g, 'Sterility Test Media').replace(/\s+,/g, ',').replace(/\s*\/\s*/g, ' / ').replace(/\s{2,}/g, ' ').trim();

const isIdDisc = p => p.code === 'EL001' || p.code === 'EL002';
function heading(p) {
  const n = clean(p.name);
  if (p.cat !== 'ast') return n;
  if (isIdDisc(p)) return p.code === 'EL001' ? n : 'Optochin Discs (5 mcg)';
  return `${n} ${p.potency} ${p.familySlug === 'ast-antifungal' || /^miconazole/i.test(p.name) ? 'Antifungal' : 'Antibiotic'} Disc`;
}
function describe(p) {
  const h = heading(p);
  if (p.code === 'EL001') return ['Oxidase discs detect cytochrome c oxidase in bacterial colonies. The test helps identify organisms such as Pseudomonas and Neisseria.'];
  if (p.code === 'EL002') return ['Optochin discs are used for the presumptive identification of Streptococcus pneumoniae, which is usually sensitive to optochin.'];
  if (p.cat === 'ast') return [`${h} is ${/^miconazole/i.test(p.name) ? 'an antifungal disc' : DRUG_CLASS[p.familySlug]} for disc diffusion (Kirby-Bauer) susceptibility testing. Each disc contains ${p.potency}.`];
  const form = p.cat === 'dcm' ? `${h} is supplied as a dehydrated powder for preparation in your own laboratory.` : `${h} is supplied ready to use and quality-controlled against reference strains.`;
  const use = USES.find(([re]) => re.test(p.name));
  return use ? [form, use[1]] : [form];
}

const S = {
  eyebrow: 'color:var(--eos-orange);font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase',
  label: 'font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--ink);margin:30px 0 12px',
  primary: 'display:block;text-align:center;background:var(--eos-orange);color:#fff;font-size:14px;font-weight:600;padding:15px 26px;border-radius:2px',
  secondary: 'display:block;text-align:center;border:1px solid var(--color-border-default);color:var(--ink);font-size:13.5px;font-weight:600;padding:13px 20px;border-radius:2px'
};
const crumbLd = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });
const crumbHtml = items => `<nav aria-label="Breadcrumb" class="crumb" style="font-size:12.5px;color:var(--eos-gray-400);margin-bottom:16px">${items.map(([n, h], i) => i === items.length - 1 ? `<span style="color:var(--ink)">${esc(n)}</span>` : `<a href="${h}">${esc(n)}</a>`).join(' &nbsp;/&nbsp; ')}</nav>`;

function page({ title, description, path, body, ld }) {
  const t = esc(title), d = esc(description), u = SITE + path;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<base href="/">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${u}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="EOS Laboratories">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F26B21">
<link rel="icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
<link rel="stylesheet" href="colors.css">
<link rel="stylesheet" href="typography.css">
<link rel="stylesheet" href="spacing.css">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&amp;display=swap">
<link rel="stylesheet" href="responsive.css">
<link rel="stylesheet" href="catalogue-pages.css">
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<div style="max-width:100%;overflow-x:clip;color:var(--ink)">
  <dc-import name="SiteHeader" hint-size="100%,190px"></dc-import>
${body}
  <dc-import name="SiteFooter" hint-size="100%,360px"></dc-import>
</div>
</x-dc>
</body>
</html>
`;
}

const productRow = p => `<li><a href="${EOS_URL.product(p)}"><span class="ref">${esc(p.code)}</span> ${esc(heading(p))}</a></li>`;
const byName = (a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code);

function productPage(p) {
  const fam = families.find(f => f.slug === p.familySlug), h = heading(p), code = encodeURIComponent(p.code);
  const path = EOS_URL.product(p), text = describe(p), aliases = EOS_ALIASES(p), packs = p.packs.map(x => x.label);
  const siblings = products.filter(x => x.familySlug === p.familySlug).sort(byName);
  const i = siblings.indexOf(p);
  const related = siblings.length < 2 ? [] : [...Array(Math.min(8, siblings.length - 1))].map((_, k) => siblings[(i + 1 + k) % siblings.length]);
  const crumbs = [['Home', '/'], ['Products', '/products.html'], [EOS_CATLABEL[p.cat], EOS_URL.category(p.cat)], [p.family, EOS_URL.family(fam)], [p.code, path]];
  const specs = [['Product code', p.code], ['Range', p.family], ['Pack sizes', packs.join(', ')]];
  if (p.cat === 'ast') { if (p.symbol) specs.push(['Symbol', p.symbol]); if (p.potency) specs.push(['Disc content', p.potency]); }
  else specs.push(['Format', p.cat === 'dcm' ? 'Dehydrated powder' : 'Ready to use']);
  if (p.cat === 'rtu') specs.push(['Sterility', 'Tested per lot']);
  if (aliases.length) specs.push(['Also known as', aliases.join(', ')]);
  specs.push(['Shelf life', 'See the expiry date on the pack, or ask us before ordering']);
  const kind = p.cat === 'dcm' ? ' Powder' : p.cat === 'rtu' && !/plate|slant|swab|kit|butt|slope/i.test(h) ? ', Ready to Use' : '';
  let title = `${h}${kind} | ${p.code} | EOS Laboratories`;
  if (title.length > 70) title = `${h} | ${p.code} | EOS`;
  return page({
    title, path,
    description: `${h} (${p.code})${p.cat === 'ast' ? '' : p.cat === 'dcm' ? ', dehydrated powder' : ', ready to use'}. Packs: ${packs.join(', ')}. Made by EOS Laboratories, India. Request a quote, COA or SDS.`,
    ld: [crumbLd(crumbs)],
    body: `
  <main>
  <div style="background:var(--eos-gray-100);padding:44px 40px">
    <div style="max-width:1180px;margin:0 auto">
      ${crumbHtml(crumbs)}
      <span style="${S.eyebrow}">${esc(p.family)}</span>
      <h1 class="serif" style="font-size:clamp(28px,3.4vw,40px);line-height:1.15;font-weight:600;margin:10px 0 0">${esc(h)}</h1>
      <div style="font-family:monospace;font-size:14px;color:var(--eos-gray-400);margin-top:10px">REF ${esc(p.code)}</div>
    </div>
  </div>
  <div class="split">
    <div>
      ${text.map(x => `<p style="color:var(--eos-gray-700);font-size:16px;line-height:1.8;margin:0 0 14px">${esc(x)}</p>`).join('\n      ')}
      <h2 style="${S.label}">Specifications</h2>
      <dl class="specs">${specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </div>
    <aside class="actions" aria-label="Order or ask">
      <h2 class="serif" style="font-size:24px;font-weight:600;margin:0">Price and availability</h2>
      <p style="font-size:14px;line-height:1.6;color:var(--eos-gray-700);margin:0">Tell us the pack size and quantity you need, and we will send a quote.</p>
      <a href="request-a-quote.html?code=${code}" rel="nofollow" style="${S.primary}">Request a quote</a>
      <a href="contact.html?code=${code}" rel="nofollow" style="${S.secondary}">Ask a technical question</a>
      <a href="downloads.html?type=COA&amp;code=${code}" rel="nofollow" style="${S.secondary}">Request COA</a>
      <a href="downloads.html?type=SDS&amp;code=${code}" rel="nofollow" style="${S.secondary}">Request SDS</a>
      <a href="downloads.html?type=TDS&amp;code=${code}" rel="nofollow" style="${S.secondary}">Request datasheet</a>
    </aside>
  </div>
  <div style="background:var(--eos-gray-100);padding:48px 40px">
    <div style="max-width:1180px;margin:0 auto">
      <h2 class="serif" style="font-size:28px;font-weight:600;margin:0 0 18px">More from ${esc(p.family)}</h2>
      <ul class="plist">${related.map(productRow).join('')}</ul>
      <p style="margin:22px 0 0;font-size:14px;font-weight:600"><a href="${EOS_URL.family(fam)}" style="color:var(--eos-orange-600)">See all ${siblings.length} products in ${esc(p.family)}</a></p>
    </div>
  </div>
  </main>
`
  });
}

function rangeHead(crumbs, eyebrow, h1, intro) {
  return `
  <main>
  <div style="background:var(--eos-gray-100);padding:44px 40px">
    <div style="max-width:1180px;margin:0 auto">
      ${crumbHtml(crumbs)}
      <span style="${S.eyebrow}">${esc(eyebrow)}</span>
      <h1 class="serif" style="font-size:clamp(30px,3.6vw,44px);line-height:1.15;font-weight:600;margin:12px 0 0">${esc(h1)}</h1>
      <p style="color:var(--eos-gray-700);font-size:16px;line-height:1.7;margin:12px 0 0;max-width:720px">${esc(intro)}</p>
    </div>
  </div>
  <div class="range">`;
}
const rangeFoot = name => `
    <div class="cta"><div><h2 class="serif" style="font-size:24px;font-weight:600;margin:0">Need a price or a document?</h2><p style="font-size:14px;color:var(--eos-gray-700);margin:6px 0 0">We can quote for any ${esc(name)} reference and send its COA or SDS on request.</p></div><a href="request-a-quote.html" style="${S.primary}">Request a quote</a></div>
  </div>
  </main>
`;
const listLd = (name, path, list) => ({ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url: SITE + path, mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: heading(p), url: SITE + EOS_URL.product(p) })) } });
const chips = (list, current) => `<nav aria-label="Ranges" class="chips">${list.map(f => `<a href="${EOS_URL.family(f)}"${f === current ? ' aria-current="page"' : ''}>${esc(f.family)}</a>`).join('')}</nav>`;

function familyPage(f) {
  const list = products.filter(p => p.familySlug === f.slug).sort(byName), path = EOS_URL.family(f), cat = EOS_CATLABEL[f.cat];
  const crumbs = [['Home', '/'], ['Products', '/products.html'], [cat, EOS_URL.category(f.cat)], [f.family, path]];
  const h1 = f.cat === 'ast' && !/discs/i.test(f.family) ? f.family + ' Susceptibility Discs' : f.cat === 'dcm' ? f.family + ' (Dehydrated)' : f.family;
  return page({
    title: `${h1} | EOS Laboratories`, path, description: FAMILY_INTRO[f.slug],
    ld: [crumbLd(crumbs), listLd(h1, path, list)],
    body: rangeHead(crumbs, cat, h1, FAMILY_INTRO[f.slug]) + `
    ${chips(families.filter(x => x.cat === f.cat), f)}
    <p style="font-size:13px;color:var(--eos-gray-400);margin:0 0 12px">${list.length} ${list.length === 1 ? 'product' : 'products'}</p>
    <ul class="plist">${list.map(productRow).join('')}</ul>` + rangeFoot(f.family)
  });
}

function categoryPage(cat) {
  const c = CATEGORIES[cat], name = EOS_CATLABEL[cat], path = EOS_URL.category(cat), fams = families.filter(f => f.cat === cat);
  const list = products.filter(p => p.cat === cat).sort(byName);
  const crumbs = [['Home', '/'], ['Products', '/products.html'], [name, path]];
  return page({
    title: `${c.title} | EOS Laboratories`, path, description: c.meta,
    ld: [crumbLd(crumbs), listLd(name, path, list)],
    body: rangeHead(crumbs, `${list.length} products`, c.title, c.intro) + `
    <p style="margin:0 0 24px;font-size:14px;font-weight:600"><a href="products.html?cat=${cat}" style="color:var(--eos-orange-600)">Search and filter this range</a></p>
    ${chips(fams)}
    ${fams.map(f => `<section><h2 class="serif" style="font-size:26px;font-weight:600;margin:34px 0 6px"><a href="${EOS_URL.family(f)}">${esc(f.family)}</a></h2>
    <p style="font-size:14.5px;line-height:1.6;color:var(--eos-gray-700);margin:0 0 12px;max-width:720px">${esc(FAMILY_INTRO[f.slug])}</p>
    <ul class="plist">${list.filter(p => p.familySlug === f.slug).map(productRow).join('')}</ul></section>`).join('\n    ')}` + rangeFoot(name)
  });
}

const files = new Map();
const add = (path, html) => { if (files.has(path)) throw new Error('Two pages share the address ' + path); files.set(path, html); };
for (const f of families) if (!FAMILY_INTRO[f.slug]) throw new Error('Add a FAMILY_INTRO entry for ' + f.slug);
Object.keys(CATEGORIES).forEach(c => add(EOS_URL.category(c), categoryPage(c)));
families.forEach(f => add(EOS_URL.family(f), familyPage(f)));
products.forEach(p => add(EOS_URL.product(p), productPage(p)));

for (const dir of ['product', 'range']) {
  mkdirSync(ROOT + dir, { recursive: true });
  for (const f of readdirSync(ROOT + dir)) if (f.endsWith('.html') && !files.has(`/${dir}/${f}`)) rmSync(`${ROOT}${dir}/${f}`);
}
for (const [path, html] of files) writeFileSync(ROOT + path.slice(1), html);

// Only addresses that are their own canonical page belong here.
const CORE = ['/', '/products.html', '/about.html', '/manufacturing.html', '/quality.html', '/industries.html', '/antimicrobial-polydiscs.html',
  '/resources.html', '/downloads.html', '/request-a-quote.html', '/contact.html', '/privacy-policy.html',
  ...['clinical', 'pharmaceutical', 'food', 'water', 'veterinary', 'research'].map(k => '/industry.html?ind=' + k),
  ...['transport', 'anaerobic', 'reagents', 'consumables', 'chromogenic', 'swabs', 'vtm', 'identification', 'qc'].map(k => '/product-category.html?c=' + k)];
writeFileSync(ROOT + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...CORE, ...files.keys()].map(u => `  <url><loc>${esc(SITE + u)}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${files.size} pages and a sitemap of ${CORE.length + files.size} addresses written.`);
