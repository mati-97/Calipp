// Dane startowe. Po pierwszym uruchomieniu aplikacja trzyma własną kopię w telefonie.
// Format: [id, nazwa, partia, typ (r = powtórzenia, t = czas), opis]
const EX = [
['pompki-sciana','Pompki przy ścianie','Klatka','r','Dłonie na ścianie na wysokości barków, ciało proste.'],
['pompki-kolana','Pompki na kolanach','Klatka','r','Biodra w linii z tułowiem, klatka blisko podłogi.'],
['pompki-podwyzszenie','Pompki z rękami na podwyższeniu','Klatka','r','Dłonie na stabilnym blacie lub łóżku.'],
['pompki','Pompki klasyczne','Klatka','r','Ciało w linii, łokcie ok. 45° od tułowia.'],
['pompki-szerokie','Pompki szerokie','Klatka','r','Dłonie szerzej niż barki.'],
['pompki-nogi-wyzej','Pompki z nogami wyżej','Klatka','r','Stopy na stabilnym podwyższeniu.'],
['pompki-lucznicze','Pompki łucznicze','Klatka','r','Ciężar na jedną rękę, druga wyprostowana. Na zmianę.'],
['pompki-diamentowe','Pompki diamentowe','Ramiona','r','Dłonie razem pod klatką.'],
['dipy-krzeslo','Dipy na krześle','Ramiona','r','Stabilne krzesło oparte o ścianę, barki nisko.'],
['pompki-pike','Pompki pike','Barki','r','Biodra wysoko, głowa schodzi przed dłonie.'],
['krazenia','Krążenia ramion','Barki','t','Rozgrzewka: duże, spokojne koła.'],
['stanie-sciana','Stanie na rękach przy ścianie','Barki','t','Brzuch napięty. Ćwicz tylko, gdy masz miejsce i pewność.'],
['superman','Superman','Plecy','r','Leżąc na brzuchu unieś ręce i nogi.'],
['anioly','Odwrotne aniołki','Plecy','r','Leżąc na brzuchu, ręce zataczają łuk nad podłogą.'],
['wioslowanie-stol','Wiosłowanie pod stołem','Plecy','r','Tylko pod ciężkim, stabilnym stołem. Najpierw sprawdź.'],
['australijskie','Podciąganie australijskie','Plecy','r','Niski drążek, pięty na podłodze.'],
['podciaganie','Podciąganie nachwytem','Plecy','r','Wymaga drążka. Pełny zakres ruchu.'],
['podciaganie-podchwyt','Podciąganie podchwytem','Ramiona','r','Wymaga drążka.'],
['przysiady','Przysiady','Nogi','r','Kolana w kierunku palców, pięty na ziemi.'],
['wykroki','Wykroki','Nogi','r','Na zmianę; liczba to powtórzenia łącznie.'],
['bulgarski','Przysiad bułgarski','Nogi','r','Tylna stopa na podwyższeniu. Liczba na każdą nogę.'],
['przysiad-wyskok','Przysiady z wyskokiem','Nogi','r','Miękkie lądowanie.'],
['pistolet','Przysiad na jednej nodze','Nogi','r','Liczba na każdą nogę. Możesz się przytrzymać.'],
['most','Most biodrowy','Nogi','r','Ściśnij pośladki na górze.'],
['lydki','Wspięcia na palce','Nogi','r','Powoli w górę i w dół.'],
['krzeselko','Krzesełko przy ścianie','Nogi','t','Uda równolegle do podłogi.'],
['plank','Deska (plank)','Brzuch','t','Napnij brzuch i pośladki.'],
['deska-bok','Deska bokiem','Brzuch','t','Połowa czasu na każdą stronę.'],
['brzuszki','Brzuszki','Brzuch','r','Odrywaj łopatki, nie ciągnij za szyję.'],
['unoszenie-nog','Unoszenie nóg leżąc','Brzuch','r','Odcinek lędźwiowy przy podłodze.'],
['hollow','Hollow hold','Brzuch','t','Lędźwie przy podłodze, ręce i nogi nad ziemią.'],
['pajacyki','Pajacyki','Cardio','t','Równe tempo.'],
['gorski','Wspinaczka (mountain climbers)','Cardio','t','Biodra nisko, szybkie nogi.'],
['burpees','Burpees','Cardio','r','Padnij, powstań, wyskocz.'],
['wysokie-kolana','Bieg z wysokimi kolanami','Cardio','t','Bieg w miejscu.']
,
['marsz','Marsz w miejscu','Rozgrzewka','t','Wysoko kolana, ręce pracują.'],
['krazenia-bioder','Krążenia bioder','Rozgrzewka','t','Ręce na biodrach, szerokie koła w obie strony.'],
['wymachy-nog','Wymachy nóg','Rozgrzewka','t','Przód i tył, po połowie czasu na nogę.'],
['sklony-dynamiczne','Skłony dynamiczne','Rozgrzewka','t','Ręce w górę i płynny skłon.'],
['roz-klatka','Rozciąganie klatki przy ścianie','Rozciąganie','t','Dłoń na ścianie, lekko skręć tułów. Zmień stronę.'],
['roz-uda','Rozciąganie przodu uda','Rozciąganie','t','Pięta do pośladka. Zmień nogę w połowie.'],
['roz-tyl','Skłon w siadzie','Rozciąganie','t','Siad prosty, sięgaj do stóp bez szarpania.'],
['roz-biodra','Wykrok rozciągający biodra','Rozciąganie','t','Biodra w przód. Zmień nogę w połowie.'],
['roz-plecy','Pozycja dziecka','Rozciąganie','t','Biodra na pięty, ręce daleko przed siebie.']
];

// [nazwa, poziom, serie, przerwa w sekundach, [[id ćwiczenia, powtórzenia lub sekundy]]]
const PL = [
['Start: całe ciało','Początkujący',2,60,[['pajacyki',30],['pompki-podwyzszenie',8],['przysiady',12],['most',12],['superman',10],['plank',20]]],
['Klatka i triceps: start','Początkujący',3,60,[['krazenia',30],['pompki-sciana',12],['pompki-kolana',8],['dipy-krzeslo',8]]],
['Nogi i brzuch: start','Początkujący',3,60,[['przysiady',12],['most',12],['lydki',15],['brzuszki',10],['plank',20]]],
['Klatka','Średni',4,75,[['pompki',12],['pompki-szerokie',10],['pompki-nogi-wyzej',8],['pompki-diamentowe',8]]],
['Plecy i biceps (drążek)','Średni',4,90,[['australijskie',10],['podciaganie',5],['podciaganie-podchwyt',5],['superman',12]]],
['Nogi','Średni',4,75,[['przysiady',20],['wykroki',20],['bulgarski',8],['krzeselko',40],['lydki',20]]],
['Brzuch i cardio','Średni',3,45,[['gorski',30],['unoszenie-nog',12],['hollow',25],['deska-bok',40],['wysokie-kolana',30]]],
['Barki i ramiona','Średni',4,75,[['krazenia',30],['pompki-pike',8],['pompki-diamentowe',10],['dipy-krzeslo',12]]],
['Całe ciało: mocny','Zaawansowany',4,90,[['burpees',12],['pompki-lucznicze',10],['podciaganie',8],['pistolet',6],['hollow',40]]],
['Siła: góra ciała (drążek)','Zaawansowany',5,120,[['podciaganie',8],['pompki-nogi-wyzej',15],['stanie-sciana',30],['pompki-lucznicze',8]]]
];

const DEFAULTS = () => ({
  v: 1,
  exercises: EX.map(([id,name,cat,type,desc]) => ({id,name,cat,type,desc})),
  plans: PL.map(([name,level,sets,rest,items],i) => ({
    id: 'plan-' + i, name, level,
    items: items.map(([ex,target]) => ({ex, target, sets: ex === 'krazenia' || ex === 'pajacyki' ? 1 : sets, rest}))
  })),
  week: {},      // dzień tygodnia (0 = niedziela) -> id planu
  history: [],
  warmup: true,
  stretch: true,
  sound: true
});
