// Lebensmittel-Datenbank: Nährwerte je 100 g (Getränke je 100 ml), Richtwerte nach gängigen Nährwerttabellen.
// Spalten: id, Name, Kategorie, kcal, Eiweiß, Fett, Kohlenhydrate, Ballaststoffe, Salz, Portionen [Bezeichnung, Gramm], Suchwörter, Alkohol (g)
// Kategorien: gemuese, obst zählen für die "Gemüse & Obst"-Auswertung.

const ROWS = [
  // --- Jans Frühstück ---
  ['haferflocken', 'Haferflocken', 'getreide', 370, 13.5, 7, 59, 10, 0, [['Portion', 60], ['kleine Portion', 40], ['große Portion', 80], ['1 EL', 10]], 'hafer flocken porridge'],
  ['miso', 'Misopaste (hell, Shiro)', 'wuerze', 200, 12, 6, 26, 5, 12, [['½ EL', 9], ['1 EL', 18], ['1 TL', 6]], 'miso misopaste'],
  ['hefeflocken', 'Hefeflocken', 'wuerze', 370, 50, 4, 35, 20, 0.1, [['1 EL', 5], ['2 EL', 10]], 'hefeflocken hefe'],
  ['leinsamen', 'Leinsamen, geschrotet', 'nuesse', 534, 18, 42, 2, 27, 0.1, [['1 EL', 10], ['2 EL', 20]], 'leinsamen lein'],
  ['chiasamen', 'Chiasamen', 'nuesse', 490, 17, 31, 8, 34, 0, [['1 EL', 12]], 'chia chiasamen'],
  ['spinat', 'Spinat, frisch', 'gemuese', 23, 2.9, 0.4, 0.6, 2.6, 0.2, [['1 Handvoll', 30], ['2 Handvoll', 60], ['Portion gegart', 150]], 'spinat blattspinat'],
  ['pakchoi', 'Pak Choi', 'gemuese', 13, 1.5, 0.2, 1.2, 1, 0.16, [['1 Handvoll', 50], ['1 Staude', 150]], 'pak choi pakchoi'],
  ['sardinen', 'Sardinen in Öl, abgetropft', 'fisch', 220, 24, 14, 0, 0, 0.9, [['1 Dose (abgetropft)', 90], ['½ Dose', 45]], 'sardinen sardine'],
  ['ingwer', 'Ingwer, frisch', 'gemuese', 80, 1.8, 0.8, 15, 2, 0, [['1 Stück (daumengroß)', 10]], 'ingwer'],
  ['zitrone', 'Zitronensaft', 'obst', 25, 0.4, 0.2, 7, 0.3, 0, [['1 EL', 10], ['½ Zitrone', 25]], 'zitrone zitronensaft'],

  // --- Jans Abendbrot ---
  ['aufstrich', 'Veganer Aufstrich (Räuchertofu, Kidneybohnen, Zwiebel)', 'huelsen', 125, 10.2, 5.4, 8.5, 3.3, 0.65, [['für 1 Scheibe', 30], ['für 2 Scheiben', 60], ['1 EL', 15]], 'aufstrich veganer aufstrich tofuaufstrich bohnenaufstrich'],
  ['huettenkaese', 'Hüttenkäse (körniger Frischkäse)', 'milch', 100, 12.5, 4.3, 2.6, 0, 0.8, [['1 Becher', 200], ['½ Becher', 100], ['125 g', 125]], 'hüttenkäse huettenkaese körniger frischkäse cottage'],
  ['magerquark', 'Magerquark', 'milch', 67, 12, 0.3, 4, 0, 0.1, [['125 g', 125], ['250 g', 250], ['1 EL', 30]], 'magerquark quark'],
  ['vollkornbrot', 'Vollkornbrot', 'brot', 220, 7, 1.5, 40, 8, 1.1, [['1 Scheibe', 50], ['2 Scheiben', 100], ['dünne Scheibe', 35]], 'vollkornbrot brot schwarzbrot'],
  ['roggenbrot', 'Roggenmischbrot / Bauernbrot', 'brot', 215, 6.5, 1.2, 43, 5.5, 1.2, [['1 Scheibe', 45], ['2 Scheiben', 90]], 'roggenbrot mischbrot bauernbrot graubrot'],
  ['knaeckebrot', 'Knäckebrot (Vollkorn)', 'brot', 340, 10, 2, 65, 16, 1, [['1 Scheibe', 10], ['3 Scheiben', 30]], 'knäckebrot knaecke'],
  ['semmel', 'Semmel / Brötchen', 'brot', 270, 9, 1.5, 54, 3, 1.3, [['1 Stück', 55]], 'semmel brötchen weckle schrippe'],
  ['vollkornsemmel', 'Vollkornsemmel', 'brot', 240, 9, 2.5, 44, 6, 1.2, [['1 Stück', 60]], 'vollkornsemmel vollkornbrötchen'],
  ['breze', 'Breze / Laugenbrezel', 'brot', 270, 8, 2.5, 52, 2.5, 2.5, [['1 Stück', 85]], 'breze brezel brezn laugenbrezel'],
  ['toast', 'Toastbrot (Vollkorn)', 'brot', 250, 9, 4, 42, 6, 1.1, [['1 Scheibe', 28]], 'toast toastbrot'],

  // --- Milchprodukte ---
  ['skyr', 'Skyr natur', 'milch', 63, 11, 0.2, 4, 0, 0.1, [['Portion', 150], ['1 Becher', 450]], 'skyr'],
  ['griech_joghurt', 'Griechischer Joghurt 10 %', 'milch', 120, 4, 10, 4, 0, 0.1, [['Portion', 150]], 'griechischer joghurt'],
  ['joghurt', 'Naturjoghurt 1,5 %', 'milch', 47, 3.5, 1.5, 4.5, 0, 0.1, [['1 Becher', 150], ['Portion', 200]], 'joghurt naturjoghurt'],
  ['milch', 'Milch 1,5 %', 'milch', 47, 3.4, 1.5, 4.8, 0, 0.1, [['1 Glas', 200], ['Schuss', 30]], 'milch'],
  ['hafermilch', 'Haferdrink', 'getraenk', 45, 0.7, 1.5, 6.6, 0.8, 0.1, [['1 Glas', 200], ['Schuss', 30]], 'hafermilch haferdrink'],
  ['proteinpudding', 'Proteinpudding (Fertigprodukt)', 'snack', 72, 10, 1.5, 4.5, 0, 0.2, [['1 Becher', 200]], 'proteinpudding protein pudding'],
  ['gouda', 'Gouda / Bergkäse (45 %)', 'milch', 360, 25, 28, 0, 0, 2, [['1 Scheibe', 25], ['2 Scheiben', 50]], 'käse gouda bergkäse emmentaler'],
  ['mozzarella', 'Mozzarella', 'milch', 250, 18, 19, 1, 0, 0.5, [['1 Kugel', 125], ['½ Kugel', 60]], 'mozzarella'],
  ['feta', 'Feta / Hirtenkäse', 'milch', 260, 17, 21, 0.5, 0, 2.7, [['Portion', 50], ['1 Packung', 200]], 'feta schafskäse hirtenkäse'],
  ['harzer', 'Harzer Käse', 'milch', 115, 28, 0.5, 0, 0, 4, [['½ Rolle', 50], ['1 Rolle', 100]], 'harzer handkäse'],
  ['parmesan', 'Parmesan', 'milch', 400, 33, 29, 0, 0, 1.6, [['1 EL gerieben', 5], ['Portion', 20]], 'parmesan'],
  ['frischkaese', 'Frischkäse (Doppelrahm)', 'milch', 250, 5.5, 23, 3.5, 0, 0.8, [['für 1 Scheibe', 20]], 'frischkäse philadelphia'],
  ['butter', 'Butter', 'fett', 740, 0.7, 83, 0.6, 0, 0, [['für 1 Scheibe', 8], ['1 EL', 15]], 'butter'],
  ['ei', 'Ei (Größe M)', 'ei', 140, 12.5, 9.5, 0.7, 0, 0.35, [['1 Ei', 58], ['2 Eier', 116], ['3 Eier', 174]], 'ei eier spiegelei rührei frühstücksei'],

  // --- Fleisch und Fisch ---
  ['haehnchen', 'Hähnchenbrust (roh gewogen)', 'fleisch', 105, 23.5, 1.2, 0, 0, 0.15, [['Portion', 150], ['1 Filet', 200]], 'hähnchen hähnchenbrust huhn hühnchen chicken geflügel'],
  ['pute', 'Putenbrust (roh gewogen)', 'fleisch', 105, 24, 1, 0, 0, 0.15, [['Portion', 150]], 'pute putenbrust truthahn'],
  ['rind', 'Rindersteak / Rinderhüfte (roh)', 'fleisch', 125, 22, 4, 0, 0, 0.15, [['Portion', 180]], 'rind steak rindfleisch hüftsteak'],
  ['hack', 'Rinderhack (roh)', 'fleisch', 250, 19, 19, 0, 0, 0.15, [['Portion', 125]], 'hack hackfleisch rinderhack'],
  ['schwein', 'Schweineschnitzel / -lende (roh)', 'fleisch', 110, 22, 2, 0, 0, 0.15, [['Portion', 150]], 'schwein schnitzel schweinefleisch lende'],
  ['schinken', 'Kochschinken', 'fleisch', 110, 20, 3, 1, 0, 2.3, [['1 Scheibe', 20], ['3 Scheiben', 60]], 'schinken kochschinken'],
  ['salami', 'Salami', 'fleisch', 380, 22, 32, 1, 0, 4.5, [['3 Scheiben', 25]], 'salami wurst'],
  ['leberkaese', 'Leberkäse', 'fleisch', 290, 12, 26, 1, 0, 2.2, [['1 Scheibe', 100]], 'leberkäse fleischkäse'],
  ['lachs', 'Lachs (roh)', 'fisch', 200, 20, 13, 0, 0, 0.1, [['1 Filet', 125]], 'lachs'],
  ['raeucherlachs', 'Räucherlachs', 'fisch', 180, 22, 10, 0, 0, 3, [['Portion', 50]], 'räucherlachs'],
  ['thunfisch', 'Thunfisch naturell (Dose, abgetropft)', 'fisch', 110, 25, 1, 0, 0, 0.8, [['1 Dose', 130], ['½ Dose', 65]], 'thunfisch thun tuna'],
  ['kabeljau', 'Kabeljau / Seelachs (roh)', 'fisch', 80, 18, 0.7, 0, 0, 0.2, [['1 Filet', 150]], 'kabeljau seelachs fischfilet weißfisch'],
  ['garnelen', 'Garnelen', 'fisch', 80, 18.5, 0.8, 0, 0, 0.5, [['Portion', 125]], 'garnelen shrimps krabben'],
  ['makrele', 'Makrele, geräuchert', 'fisch', 220, 21, 15, 0, 0, 2.5, [['1 Filet', 100]], 'makrele'],

  // --- Hülsenfrüchte und Soja ---
  ['raeuchertofu', 'Räuchertofu', 'huelsen', 160, 17, 9, 2, 1, 1.4, [['Portion', 100], ['1 Packung', 200]], 'räuchertofu'],
  ['tofu', 'Tofu natur', 'huelsen', 125, 13, 7.5, 1.5, 0.5, 0, [['Portion', 100], ['1 Packung', 200]], 'tofu'],
  ['tempeh', 'Tempeh', 'huelsen', 190, 19, 11, 4, 6, 0, [['Portion', 100]], 'tempeh'],
  ['linsen', 'Linsen, gekocht', 'huelsen', 115, 9, 0.4, 16, 8, 0, [['Portion', 200], ['1 EL', 20]], 'linsen'],
  ['kichererbsen', 'Kichererbsen (Dose, abgetropft)', 'huelsen', 120, 7, 2.5, 15, 6, 0.3, [['½ Dose', 120], ['1 Dose', 240]], 'kichererbsen'],
  ['kidney', 'Kidneybohnen (Dose, abgetropft)', 'huelsen', 100, 8.4, 0.6, 14, 7, 0.3, [['½ Dose', 125], ['1 Dose', 250]], 'kidneybohnen bohnen'],
  ['edamame', 'Edamame', 'huelsen', 120, 11, 5, 4, 5, 0, [['Portion', 100]], 'edamame sojabohnen'],
  ['hummus', 'Hummus', 'huelsen', 250, 7, 18, 12, 6, 1.1, [['1 EL', 20], ['Portion', 60]], 'hummus humus'],

  // --- Beilagen ---
  ['reis', 'Reis, gekocht', 'getreide', 130, 2.7, 0.3, 28, 0.4, 0, [['Portion', 200], ['kleine Portion', 120]], 'reis'],
  ['vollkornreis', 'Vollkornreis, gekocht', 'getreide', 125, 2.8, 1, 25, 1.8, 0, [['Portion', 200]], 'vollkornreis naturreis'],
  ['nudeln', 'Nudeln, gekocht', 'getreide', 150, 5.2, 0.9, 30, 1.7, 0, [['Portion', 250], ['kleine Portion', 150]], 'nudeln pasta spaghetti penne'],
  ['vollkornnudeln', 'Vollkornnudeln, gekocht', 'getreide', 140, 5.5, 1, 26, 4, 0, [['Portion', 250]], 'vollkornnudeln vollkornpasta'],
  ['kartoffeln', 'Kartoffeln, gekocht', 'getreide', 72, 2, 0.1, 15, 1.7, 0, [['Portion', 250], ['1 Kartoffel', 80]], 'kartoffeln kartoffel salzkartoffeln pellkartoffeln'],
  ['quinoa', 'Quinoa, gekocht', 'getreide', 120, 4.4, 1.9, 19, 2.8, 0, [['Portion', 180]], 'quinoa'],
  ['muesli', 'Müsli ohne Zucker', 'getreide', 360, 10, 6, 60, 9, 0, [['Portion', 50]], 'müsli muesli'],
  ['knoedel', 'Knödel (Semmel- oder Kartoffelknödel)', 'getreide', 190, 6, 4, 32, 2, 1, [['1 Knödel', 120], ['2 Knödel', 240]], 'knödel klöße kloß semmelknödel'],
  ['pommes', 'Pommes frites', 'getreide', 290, 3.4, 15, 35, 3, 0.5, [['Portion', 150]], 'pommes fritten'],

  // --- Gemüse ---
  ['brokkoli', 'Brokkoli', 'gemuese', 34, 3.8, 0.2, 2.7, 3, 0, [['Portion', 200]], 'brokkoli broccoli'],
  ['tomate', 'Tomate', 'gemuese', 18, 1, 0.2, 2.6, 1.3, 0, [['1 Tomate', 100], ['Portion', 150]], 'tomate tomaten cherrytomaten'],
  ['gurke', 'Gurke', 'gemuese', 12, 0.6, 0.2, 1.8, 0.5, 0, [['Portion', 150], ['½ Gurke', 200]], 'gurke salatgurke'],
  ['paprika', 'Paprika', 'gemuese', 27, 1, 0.3, 5, 1.6, 0, [['1 Schote', 150], ['½ Schote', 75]], 'paprika'],
  ['karotte', 'Karotte', 'gemuese', 36, 0.9, 0.2, 6.8, 3.6, 0.1, [['1 Karotte', 80]], 'karotte karotten möhre möhren'],
  ['zwiebel', 'Zwiebel', 'gemuese', 30, 1.2, 0.1, 5, 1.8, 0, [['1 Zwiebel', 80]], 'zwiebel zwiebeln'],
  ['salat', 'Blattsalat', 'gemuese', 14, 1.2, 0.2, 1.3, 1.3, 0, [['Schüssel', 100]], 'salat blattsalat kopfsalat feldsalat rucola'],
  ['zucchini', 'Zucchini', 'gemuese', 19, 1.6, 0.4, 2, 1.1, 0, [['Portion', 200]], 'zucchini'],
  ['pilze', 'Champignons / Pilze', 'gemuese', 22, 3, 0.3, 0.5, 2, 0, [['Portion', 150]], 'pilze champignons'],
  ['sauerkraut', 'Sauerkraut', 'gemuese', 20, 1.5, 0.3, 1, 2.1, 1.3, [['Portion', 150]], 'sauerkraut'],
  ['rotkohl', 'Rotkohl / Blaukraut', 'gemuese', 30, 1.5, 0.2, 5, 2.5, 0.5, [['Portion', 150]], 'rotkohl blaukraut'],
  ['gemuesemix', 'Gemüsemischung (TK)', 'gemuese', 45, 2.5, 0.4, 6, 3, 0.1, [['Portion', 200]], 'gemüse gemüsemischung pfannengemüse'],
  ['avocado', 'Avocado', 'gemuese', 160, 2, 15, 1, 6, 0, [['½ Avocado', 70], ['1 Avocado', 140]], 'avocado'],
  ['rote_bete', 'Rote Bete, gekocht', 'gemuese', 43, 1.6, 0.2, 8, 2.5, 0.2, [['Portion', 100]], 'rote bete rote beete'],

  // --- Obst ---
  ['apfel', 'Apfel', 'obst', 54, 0.3, 0.2, 12, 2.3, 0, [['1 Apfel', 150]], 'apfel äpfel'],
  ['banane', 'Banane', 'obst', 95, 1.1, 0.2, 21, 2, 0, [['1 Banane', 120]], 'banane bananen'],
  ['beeren', 'Beeren (TK oder frisch)', 'obst', 40, 1, 0.5, 6, 4, 0, [['1 Handvoll', 80], ['Portion', 125]], 'beeren heidelbeeren himbeeren erdbeeren blaubeeren'],
  ['orange', 'Orange / Mandarinen', 'obst', 47, 1, 0.2, 9, 2.2, 0, [['1 Orange', 150], ['1 Mandarine', 60]], 'orange mandarine clementine'],
  ['kiwi', 'Kiwi', 'obst', 60, 1, 0.6, 10, 3, 0, [['1 Kiwi', 75]], 'kiwi'],
  ['birne', 'Birne', 'obst', 55, 0.5, 0.3, 12, 3, 0, [['1 Birne', 160]], 'birne birnen'],
  ['trauben', 'Weintrauben', 'obst', 70, 0.7, 0.3, 16, 1.5, 0, [['Handvoll', 100]], 'trauben weintrauben'],

  // --- Nüsse, Fette ---
  ['walnuesse', 'Walnüsse', 'nuesse', 670, 15, 63, 7, 6, 0, [['1 Handvoll', 25], ['1 EL', 10]], 'walnüsse walnuss'],
  ['mandeln', 'Mandeln', 'nuesse', 590, 24, 54, 6, 12, 0, [['1 Handvoll', 25]], 'mandeln'],
  ['erdnuesse', 'Erdnüsse, geröstet', 'nuesse', 590, 25, 49, 12, 8, 0.8, [['1 Handvoll', 25]], 'erdnüsse'],
  ['erdnussbutter', 'Erdnussmus', 'nuesse', 620, 25, 50, 12, 8, 0, [['1 EL', 15], ['1 TL', 6]], 'erdnussbutter erdnussmus'],
  ['kuerbiskerne', 'Kürbiskerne', 'nuesse', 580, 35, 46, 4, 9, 0, [['1 EL', 10], ['1 Handvoll', 25]], 'kürbiskerne'],
  ['olivenoel', 'Olivenöl / Rapsöl', 'fett', 880, 0, 100, 0, 0, 0, [['1 EL', 10], ['1 TL', 4]], 'öl olivenöl rapsöl'],

  // --- Kantine und Gerichte (grobe Schätzungen) ---
  ['k_fleisch', 'Kantine: Fleischgericht mit Beilage', 'gericht', 150, 8, 7, 13, 1.5, 0.7, [['1 Teller', 500], ['kleiner Teller', 350]], 'kantine fleischgericht mittagessen braten'],
  ['k_fisch', 'Kantine: Fischgericht mit Beilage', 'gericht', 130, 7.5, 5.5, 12, 1.5, 0.6, [['1 Teller', 450]], 'kantine fischgericht fisch'],
  ['k_veggie', 'Kantine: vegetarisch / Pasta', 'gericht', 140, 5, 5, 18, 2, 0.6, [['1 Teller', 500]], 'kantine vegetarisch pasta auflauf'],
  ['k_eintopf', 'Kantine: Eintopf / Suppe', 'gericht', 70, 3.5, 2.5, 8, 2, 0.8, [['1 Teller', 350], ['1 Tasse', 200]], 'kantine suppe eintopf'],
  ['k_salat', 'Kantine: Salatbar (mit Dressing)', 'gemuese', 70, 2, 5, 4, 2, 0.5, [['1 Schale', 250], ['kleine Schale', 150]], 'kantine salatbar salatteller'],
  ['pizza', 'Pizza', 'gericht', 250, 10, 9, 31, 2, 1.3, [['1 Pizza', 350], ['½ Pizza', 175]], 'pizza'],
  ['doener', 'Döner', 'gericht', 230, 13, 11, 20, 1.5, 1.3, [['1 Döner', 350]], 'döner kebab'],
  ['burger', 'Burger', 'gericht', 250, 13, 12, 22, 1.5, 1.2, [['1 Burger', 230]], 'burger hamburger'],
  ['leberkaessemmel', 'Leberkässemmel', 'gericht', 275, 10, 15, 25, 1.5, 1.8, [['1 Stück', 180]], 'leberkässemmel leberkäsesemmel'],
  ['weisswurst', 'Weißwurst', 'fleisch', 270, 11, 24, 1, 0, 1.8, [['1 Paar', 140]], 'weißwurst weisswurst'],
  ['kuchen', 'Kuchen', 'suess', 350, 5, 16, 45, 1.5, 0.3, [['1 Stück', 100]], 'kuchen torte'],

  // --- Snacks und Süßes ---
  ['linsenchips', 'Linsenchips', 'snack', 440, 14, 16, 58, 7, 1.8, [['1 Handvoll', 25], ['1 Tüte', 75]], 'linsenchips chips'],
  ['schokolade', 'Zartbitterschokolade 70 %', 'suess', 570, 9, 42, 33, 11, 0, [['1 Rippe', 10], ['3 Rippen', 30]], 'schokolade schoki'],
  ['gummibaerchen', 'Gummibärchen', 'suess', 340, 7, 0.1, 77, 0, 0.1, [['1 Handvoll', 25]], 'gummibärchen'],
  ['honig', 'Honig / Marmelade', 'suess', 300, 0.4, 0, 75, 0, 0, [['1 TL', 8], ['1 EL', 20]], 'honig marmelade konfitüre'],
  ['ketchup', 'Ketchup', 'wuerze', 100, 1.2, 0.2, 23, 0.3, 1.8, [['1 EL', 15]], 'ketchup'],

  // --- Getränke ---
  ['bier', 'Bier, hell', 'alkohol', 43, 0.5, 0, 3.2, 0, 0, [['1 Halbe (0,5 l)', 500], ['1 Flasche (0,33 l)', 330], ['1 Maß', 1000]], 'bier helles pils halbe', 3.9],
  ['weissbier', 'Weißbier', 'alkohol', 45, 0.5, 0, 3.5, 0, 0, [['0,5 l', 500]], 'weißbier weizen hefeweizen', 4],
  ['bier_af', 'Bier, alkoholfrei', 'getraenk', 25, 0.4, 0, 5, 0, 0, [['0,5 l', 500], ['0,33 l', 330]], 'alkoholfrei alkoholfreies'],
  ['wein', 'Wein', 'alkohol', 75, 0.1, 0, 2, 0, 0, [['1 Glas (0,2 l)', 200], ['kleines Glas (0,1 l)', 100]], 'wein rotwein weißwein', 9.5],
  ['schorle', 'Apfelschorle', 'getraenk', 24, 0, 0, 5.5, 0, 0, [['1 Glas', 300], ['0,5 l', 500]], 'schorle apfelschorle'],
  ['saft', 'Orangensaft', 'getraenk', 45, 0.7, 0.2, 9, 0.2, 0, [['1 Glas', 200]], 'saft orangensaft'],
  ['cappuccino', 'Cappuccino / Milchkaffee', 'getraenk', 30, 1.7, 1.5, 2.5, 0, 0.05, [['1 Tasse', 200]], 'cappuccino milchkaffee latte'],
  ['kaffee', 'Kaffee schwarz / Tee', 'getraenk', 2, 0.2, 0, 0, 0, 0, [['1 Tasse', 200]], 'kaffee tee espresso'],
];

export const FOODS = ROWS.map(([id, name, cat, kcal, p, f, c, fib, salt, portions, words, alc = 0]) => ({
  id, name, cat, per100: { kcal, p, f, c, fib, salt, alc }, portions, words: words.split(' '),
}));

export const CATS = {
  gemuese: 'Gemüse', obst: 'Obst', getreide: 'Getreide & Beilagen', brot: 'Brot', milch: 'Milchprodukte', ei: 'Eier',
  fleisch: 'Fleisch & Wurst', fisch: 'Fisch', huelsen: 'Hülsenfrüchte & Tofu', nuesse: 'Nüsse & Samen', fett: 'Fette & Öle',
  gericht: 'Gerichte & Kantine', snack: 'Snacks', suess: 'Süßes', wuerze: 'Würzen', getraenk: 'Getränke', alkohol: 'Alkohol', eigen: 'Eigene',
};

// Zielwerte aus Jans Ernährungsplan (Stand 30.11.2026)
export const DEFAULT_GOALS = {
  kcal: 2200, kcalTol: 100, kcalWander: 2900, kcalTraining: 2300,
  pMin: 155, pMax: 170, pMeal: 35, fMin: 65, fMax: 75, cMin: 200, cMax: 230,
  fib: 30, salt: 6, vegFruit: 500,
};

// Vorlagen für typische Mahlzeiten: [Lebensmittel-id, Gramm]
export const DEFAULT_TEMPLATES = [
  { id: 't-fr-huette', name: 'Frühstück mit Hüttenkäse', meal: 'frueh', items: [['haferflocken', 60], ['miso', 9], ['hefeflocken', 5], ['leinsamen', 10], ['spinat', 30], ['huettenkaese', 200]] },
  { id: 't-fr-eier', name: 'Frühstück mit 2 Eiern', meal: 'frueh', items: [['haferflocken', 60], ['miso', 9], ['hefeflocken', 5], ['leinsamen', 10], ['spinat', 30], ['ei', 116]] },
  { id: 't-fr-sardinen', name: 'Frühstück mit Sardinen', meal: 'frueh', items: [['haferflocken', 60], ['miso', 9], ['hefeflocken', 5], ['leinsamen', 10], ['spinat', 30], ['sardinen', 90]] },
  { id: 't-abend', name: 'Abendbrot: Aufstrich + Hüttenkäse', meal: 'abend', items: [['vollkornbrot', 100], ['aufstrich', 60], ['huettenkaese', 125]] },
  { id: 't-abend-quark', name: 'Abendbrot + Magerquark', meal: 'abend', items: [['vollkornbrot', 100], ['aufstrich', 60], ['huettenkaese', 125], ['magerquark', 125]] },
  { id: 't-snack', name: 'Snack vor dem Training', meal: 'snack', items: [['magerquark', 250], ['apfel', 150], ['walnuesse', 10]] },
  { id: 't-bier', name: 'Mittwoch: 2 Halbe', meal: 'abend', items: [['bier', 1000]] },
];

export const MEALS = [
  { id: 'frueh', name: 'Frühstück', short: 'Frühstück', main: true },
  { id: 'mittag', name: 'Mittagessen', short: 'Mittag', main: true },
  { id: 'snack', name: 'Snack', short: 'Snack', main: false },
  { id: 'abend', name: 'Abendessen', short: 'Abend', main: true },
];

export function mealForNow(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  return h < 10.5 ? 'frueh' : h < 14.5 ? 'mittag' : h < 17.5 ? 'snack' : 'abend';
}

// ---------- Text erkennen ohne KI ----------
const norm = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9,.½ ]/g, ' ').replace(/\s+/g, ' ').trim();
export { norm };

const NUMWORDS = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, halb: 0.5, halbe: 0.5, halben: 0.5, halber: 0.5, anderthalb: 1.5, eineinhalb: 1.5, '½': 0.5 };
// Einheit im Text -> Wortstamm in den Portionsbezeichnungen
const UNITS = [
  [/^(kg|kilo)$/, { g: 1000 }], [/^(g|gr|gramm)$/, { g: 1 }], [/^(ml|milliliter)$/, { g: 1 }], [/^(l|liter)$/, { g: 1000 }],
  [/^(el|essloeffel)$/, { p: 'el' }], [/^(tl|teeloeffel)$/, { p: 'tl' }], [/^scheiben?$/, { p: 'scheibe' }],
  [/^(stueck|stk)$/, { p: '' }], [/^bechern?$/, { p: 'becher' }], [/^dosen?$/, { p: 'dose' }], [/^(glas|glaeser)$/, { p: 'glas' }],
  [/^portionen?$/, { p: 'portion' }], [/^handvoll$/, { p: 'handvoll' }], [/^teller$/, { p: 'teller' }], [/^(tasse|tassen)$/, { p: 'tasse' }],
  [/^(flasche|flaschen)$/, { p: 'flasche' }], [/^(mass|masse)$/, { p: 'mass' }], [/^(schale|schuessel)$/, { p: 'schale' }],
];

export function findFood(text, foods) {
  const t = ' ' + norm(text) + ' ';
  let best = null, bestLen = 0;
  // "Kantine …" meint ein ganzes Gericht
  if (t.includes('kantine')) foods = [...foods.filter(f => f.id.startsWith('k_')), ...foods.filter(f => !f.id.startsWith('k_'))];
  for (const f of foods) {
    for (const w of [...f.words, f.name]) {
      const nw = norm(w);
      if (nw.length < 3) continue;
      if (t.includes(nw) && nw.length > bestLen) { best = f; bestLen = nw.length; }
    }
  }
  return best;
}

// "2 Scheiben Vollkornbrot, 200 g Hüttenkäse und eine Halbe Bier" -> [{ text, food, grams, portion }]
export function parseText(text, foods) {
  const parts = text.split(/\n|,|;|\+|\bund\b|\bmit\b|\bdazu\b|\bsowie\b/i).map(s => s.trim()).filter(s => s.length > 1);
  return parts.map(part => {
    const words = norm(part).split(' ');
    let qty = null, unit = null, i = 0;
    for (; i < Math.min(words.length, 3); i++) {
      const w = words[i];
      const m = /^(\d+(?:[.,]\d+)?)([a-z]*)$/.exec(w);
      if (m && qty == null) { qty = parseFloat(m[1].replace(',', '.')); if (m[2]) unit = UNITS.find(([re]) => re.test(m[2]))?.[1] || null; continue; }
      if (NUMWORDS[w] != null && qty == null) { qty = NUMWORDS[w]; continue; }
      const u = UNITS.find(([re]) => re.test(w));
      if (u && !unit) { unit = u[1]; continue; }
      break;
    }
    const food = findFood(part, foods);
    if (!food) return { text: part, food: null, grams: 0 };
    let grams;
    // "eine Halbe" (Bier) = 0,5 l
    if (/\bhalbe\b/.test(norm(part)) && food.cat === 'alkohol') grams = 500 * (qty && qty >= 1 ? qty : 1);
    else if (unit?.g) grams = (qty ?? 1) * unit.g;
    else {
      const portion = (unit?.p ? food.portions.find(([l]) => norm(l).includes(unit.p)) : null) || food.portions[0];
      // "2 Scheiben": Portion für 1 Stück suchen, falls die erste schon mehrere meint
      const one = food.portions.find(([l]) => /^1 /.test(l) && (!unit?.p || norm(l).includes(unit.p)));
      const base = qty != null && one ? one : portion;
      grams = base[1] * (qty ?? 1);
    }
    return { text: part, food, grams: Math.round(grams) };
  });
}
