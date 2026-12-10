// Bildtrainer: описание фотографии по шагам. Для каждого набора — слова к его фотографии и пример фразы на каждый шаг.
// Шаги одни и те же для всех картинок; шестой шаг — первый вопрос экзаменатора из набора (t2.ask[0]).
export const STEPS = [
  { ru: 'Тема', q: 'Was sehen Sie auf dem Bild? Was ist das Thema?', tip: 'Одно предложение: что это за место или ситуация в целом.',
    start: ['Auf dem Bild sehe ich …', 'Das Bild zeigt …', 'Das Foto ist in / im / auf … gemacht.'] },
  { ru: 'Кто и где', q: 'Wer ist auf dem Bild? Wo sind die Personen?', tip: 'Назовите всех людей и место. Сколько их, кто они друг другу.',
    start: ['Auf dem Bild sind …', 'Ich sehe eine Frau / einen Mann / zwei Kinder …', 'Die Personen sind in / im / auf …'] },
  { ru: 'Что делают', q: 'Was machen die Personen?', tip: 'Про каждого — одно предложение с глаголом в настоящем времени.',
    start: ['Die Frau … gerade …', 'Der Mann …', 'Sie … zusammen …'] },
  { ru: 'Детали', q: 'Wie sehen die Personen aus? Was sieht man noch?', tip: 'Одежда, предметы, где что находится, погода или настроение.',
    start: ['Links / Rechts / In der Mitte …', 'Im Hintergrund / Im Vordergrund sieht man …', 'Die Frau trägt …', 'Er sieht … aus.'] },
  { ru: 'Предположение', q: 'Was glauben Sie: Was für eine Situation ist das?', tip: 'То, чего на фото не видно: кто эти люди, почему они здесь, что будет дальше.',
    start: ['Ich glaube, dass …', 'Vielleicht …', 'Wahrscheinlich …', 'Es sieht so aus, als ob …'] },
  { ru: 'Свой опыт', q: '', tip: 'Два-три предложения о себе и пример из жизни.',
    start: ['Bei mir ist das so: …', 'Ich … oft / selten …, weil …', 'Einmal habe ich …'] },
];

const w = (...a) => a; // [немецкое слово, перевод]
export const BILD = {
  s01: {
    words: [w('die Familie', 'семья'), w('die Küche', 'кухня'), w('der Tisch', 'стол'), w('der Teller', 'тарелка'), w('die Gabel', 'вилка'), w('die Schüssel', 'миска'),
      w('die Nudeln / die Spaghetti', 'макароны / спагетти'), w('die Soße', 'соус'), w('zusammen essen', 'есть вместе'), w('sich unterhalten', 'разговаривать'), w('der Küchenschrank', 'кухонный шкаф')],
    ex: ['Auf dem Bild sehe ich eine Familie beim Essen.', 'Am Tisch sitzen eine Frau, ein Mann, ein Junge und ein Mädchen. Sie sind in der Küche.',
      'Sie essen zusammen Spaghetti und unterhalten sich. Das Mädchen hält eine Gabel in der Hand.', 'Rechts sieht man den Mann von hinten. Auf dem Tisch steht eine Schüssel mit Soße. Im Hintergrund sind weiße Küchenschränke.',
      'Ich glaube, dass das Eltern mit ihren Kindern sind. Wahrscheinlich ist es Abend und sie erzählen von ihrem Tag.', 'Bei mir ist das so: Wir essen nur am Wochenende alle zusammen, weil ich unter der Woche lange arbeite.'],
  },
  s02: {
    words: [w('die Arztpraxis', 'кабинет врача, практика'), w('die Ärztin / der Arzt', 'врач'), w('der Patient', 'пациент'), w('der Blutdruck', 'давление'), w('den Blutdruck messen', 'измерять давление'),
      w('untersuchen', 'осматривать'), w('der Kittel', 'халат'), w('begleiten', 'сопровождать'), w('der Termin', 'запись, приём'), w('zuschauen', 'смотреть, наблюдать')],
    ex: ['Auf dem Bild sehe ich ein Zimmer in einer Arztpraxis.', 'Ich sehe eine Ärztin, einen jungen Mann und eine junge Frau. Sie sind im Behandlungszimmer.',
      'Die Ärztin misst dem Mann den Blutdruck. Die Frau sitzt daneben und schaut zu.', 'Die Ärztin hat lange blonde Haare und trägt einen weißen Kittel. Der Mann trägt ein weißes T-Shirt. Im Hintergrund ist ein weißer Schrank.',
      'Ich glaube, dass der Mann krank ist. Vielleicht ist die Frau seine Freundin und hat ihn begleitet.', 'Ich gehe selten zum Arzt, weil ich gesund bin. Einmal habe ich drei Wochen auf einen Termin gewartet.'],
  },
  s03: {
    words: [w('der Supermarkt', 'супермаркет'), w('die Kasse', 'касса'), w('bezahlen', 'платить'), w('mit dem Handy bezahlen', 'платить телефоном'), w('die Einkäufe', 'покупки'),
      w('einpacken', 'упаковывать, складывать'), w('die Papiertüte', 'бумажный пакет'), w('das Band', 'лента (на кассе)'), w('das Kopftuch', 'платок'), w('die Mütze', 'шапка'), w('die Kassiererin / der Kassierer', 'кассир')],
    ex: ['Das Bild zeigt eine Kasse im Supermarkt.', 'Ich sehe eine Frau und einen Mann. Sie stehen an der Kasse im Supermarkt.',
      'Die Frau bezahlt mit dem Handy. Der Mann packt die Einkäufe in eine Papiertüte.', 'Die Frau trägt ein Kopftuch und eine Jeansjacke, der Mann eine blaue Mütze. Auf dem Band steht eine Ananas. Links sieht man die Kassiererin.',
      'Ich glaube, dass die beiden ein Paar sind. Wahrscheinlich kaufen sie für das Wochenende ein.', 'Ich kaufe meistens am Samstag ein, weil ich dann Zeit habe. Ich bezahle fast immer mit Karte.'],
  },
  s04: {
    words: [w('die Haltestelle', 'остановка'), w('warten auf', 'ждать (чего-то)'), w('der Bus / die Straßenbahn', 'автобус / трамвай'), w('die Bank', 'скамейка'), w('der Rucksack', 'рюкзак'),
      w('das Geländer', 'перила, ограждение'), w('auf das Handy schauen', 'смотреть в телефон'), w('das Geschäft', 'магазин'), w('die Verspätung', 'опоздание'), w('pünktlich', 'вовремя')],
    ex: ['Auf dem Bild sehe ich eine Haltestelle in einer Stadt.', 'Auf dem Bild sind mehrere Personen: Frauen und Männer. Sie sind an einer Haltestelle.',
      'Sie warten auf den Bus oder die Straßenbahn. Viele schauen auf ihr Handy.', 'Links steht eine Frau mit Rucksack, ein Mann sitzt auf der Bank. Rechts stehen zwei Männer am Geländer. Im Hintergrund sind Geschäfte. Die Sonne scheint.',
      'Ich glaube, dass die Leute zur Arbeit fahren. Vielleicht hat der Bus Verspätung.', 'Ich fahre jeden Tag mit dem Bus zum Kurs, weil ich kein Auto habe. Manchmal kommt der Bus nicht pünktlich.'],
  },
  s05: {
    words: [w('das Büro', 'офис'), w('der Schreibtisch', 'письменный стол'), w('der Laptop', 'ноутбук'), w('die Kollegin / der Kollege', 'коллега'), w('das Blatt Papier', 'лист бумаги'),
      w('der Pullover', 'свитер'), w('die Pflanze', 'растение'), w('das Fenster', 'окно'), w('besprechen', 'обсуждать'), w('sich konzentrieren', 'сосредоточиться')],
    ex: ['Das Bild zeigt ein helles Büro.', 'Ich sehe zwei Frauen und einen Mann. Sie sind im Büro, wahrscheinlich sind sie Kollegen.',
      'Die Frauen arbeiten an ihren Laptops. Eine Frau liest ein Blatt Papier. Der Mann steht am Tisch.', 'Die Frau vorne trägt eine braune Jacke, der Mann einen roten Pullover. Links ist ein großes Fenster, hinten steht eine Pflanze.',
      'Ich glaube, dass sie zusammen an einem Projekt arbeiten. Vielleicht möchte der Mann etwas besprechen.', 'Ich verstehe mich gut mit meinen Kollegen. Wir machen zusammen Pause und sie helfen mir, wenn ich etwas nicht verstehe.'],
  },
  s06: {
    words: [w('der Unterricht', 'занятие, урок'), w('der Lehrer / die Lehrerin', 'учитель'), w('die Kursteilnehmerin', 'участница курса'), w('erklären', 'объяснять'), w('zuhören', 'слушать'),
      w('die Tafel', 'доска'), w('das Heft', 'тетрадь'), w('der Stift', 'ручка, карандаш'), w('die Brille', 'очки'), w('die Weste', 'жилет'), w('Notizen machen', 'делать записи')],
    ex: ['Auf dem Bild sehe ich einen Unterrichtsraum.', 'Ich sehe einen Lehrer und zwei junge Frauen. Sie sind in einem Kurs.',
      'Der Lehrer erklärt etwas. Die Frauen sitzen am Tisch und hören zu.', 'Der Lehrer trägt eine Brille, ein hellblaues Hemd und eine Weste. Eine Frau hat blaue Haare. Auf dem Tisch liegen ein Heft und Stifte. Im Hintergrund ist eine Tafel.',
      'Ich glaube, dass das ein Sprachkurs ist. Vielleicht lernen die Frauen für eine Prüfung.', 'Ich lerne am besten im Kurs, weil ich dort viel spreche. Zu Hause wiederhole ich die neuen Wörter.'],
  },
  s07: {
    words: [w('der Spielplatz', 'детская площадка'), w('die Rutsche', 'горка'), w('rutschen', 'кататься с горки'), w('die Arme heben', 'поднимать руки'), w('die Brücke', 'мостик'),
      w('lächeln', 'улыбаться'), w('aufpassen auf', 'присматривать за'), w('die Jacke', 'куртка'), w('der Baum', 'дерево'), w('Spaß haben', 'получать удовольствие')],
    ex: ['Das Bild zeigt einen Spielplatz.', 'Ich sehe ein Mädchen und eine Frau. Sie sind draußen auf dem Spielplatz.',
      'Das Mädchen sitzt oben auf der Rutsche und hebt die Arme. Die Frau schaut zu und lächelt.', 'Das Mädchen trägt eine rosa Jacke, die Frau eine helle Jacke. Sie steht auf einer kleinen Brücke. Im Hintergrund sind Bäume, der Himmel ist grau.',
      'Ich glaube, dass die Frau die Mutter ist und auf das Kind aufpasst. Das Mädchen hat viel Spaß.', 'Am Wochenende gehe ich oft mit meinen Kindern in den Park. Dort können sie spielen, und ich treffe andere Eltern.'],
  },
  s08: {
    words: [w('der Umzug', 'переезд'), w('umziehen', 'переезжать'), w('der Karton', 'картонная коробка'), w('tragen', 'нести; носить (одежду)'), w('die Kiste', 'ящик'),
      w('die Pflanze', 'растение'), w('schwer', 'тяжёлый'), w('die neue Wohnung', 'новая квартира'), w('einziehen', 'въезжать'), w('helfen', 'помогать')],
    ex: ['Auf dem Bild sehe ich einen Umzug.', 'Ich sehe eine Frau und einen Mann. Sie sind auf der Straße vor einem Haus.',
      'Der Mann trägt zwei große Kartons. Die Frau trägt eine Kiste mit Pflanzen.', 'Beide lächeln. Auf den Kartons stehen englische Wörter. Die Sonne scheint.',
      'Ich glaube, dass sie ein Paar sind und heute in eine neue Wohnung einziehen. Wahrscheinlich sind die Kartons schwer.', 'Ich bin in Deutschland einmal umgezogen. Meine Freunde haben mir geholfen, und es hat einen ganzen Tag gedauert.'],
  },
};
