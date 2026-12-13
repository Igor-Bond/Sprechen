// Дополнительные фотографии для Teil 2 «Über Erfahrungen sprechen» — без рассказа о себе и планирования.
// Формат t2 тот же, что в наборах sNN.js (первый говорящий в образце — «вы», второй — экзаменатор);
// bild — слова к фотографии и пример на каждый из шести шагов тренажёра «Bild beschreiben» (как в bild.js).
// Фотографии попадают в Aufgaben, в «Bild beschreiben» и в случайный вариант прогона (Zufall).
const bild = (n, t2, b) => ({ id: `b0${n}`.slice(-3), title: `Bild ${n}`, about: t2.topic.replace(/^Thema:\s*/, ''), t2, bild: b });

export const BILDER = [
  bild(1, {
    img: 'kochen.jpg', topic: 'Thema: Kochen und Backen',
    pic: 'In einer hellen Küche. Eine Frau mit kurzen blonden Haaren, ein Junge und ein Mann mit grauen Haaren stehen an einem Holztisch. Alle drei tragen weiße Schürzen. Der Mann schüttet Mehl in eine große weiße Schüssel, die Frau rührt, der Junge steht in der Mitte und schaut zu. Auf dem Tisch stehen blaue Schüsseln. Im Hintergrund sieht man ein großes Fenster, einen Kühlschrank und einen Backofen.',
    ask: ['Kochen oder backen Sie gern? Was machen Sie oft?', 'Welches Gericht aus Ihrem Heimatland mögen Sie besonders?'],
    sample: [
      ['m1', 'Auf dem Bild sehe ich eine helle Küche. Eine Frau, ein Mann und ein Junge stehen an einem Tisch aus Holz. Alle drei tragen weiße Schürzen. Der Mann schüttet Mehl in eine große weiße Schüssel, und die Frau rührt. Der Junge steht in der Mitte und schaut genau zu. Auf dem Tisch stehen noch zwei blaue Schüsseln. Im Hintergrund sieht man ein großes Fenster und einen Kühlschrank. Ich glaube, sie backen zusammen einen Kuchen. Vielleicht sind das die Großeltern mit ihrem Enkel.'],
      ['f1', 'Kochen oder backen Sie gern? Was machen Sie oft?'],
      ['m1', 'Ja, ich koche sehr gern, vor allem am Wochenende, wenn ich Zeit habe. Unter der Woche mache ich oft etwas Einfaches, zum Beispiel Nudeln mit Gemüse oder eine Suppe. Backen kann ich nicht so gut. Den Kuchen kauft bei uns meistens meine Frau in der Bäckerei.'],
      ['f1', 'Welches Gericht aus Ihrem Heimatland mögen Sie besonders?'],
      ['m1', 'Ich komme aus der Ukraine und mag besonders Borschtsch. Das ist eine rote Suppe mit Kohl, Kartoffeln und Fleisch. Meine Mutter hat sie jeden Sonntag gekocht. Hier in Deutschland koche ich sie selbst, aber bei meiner Mutter schmeckt sie besser.'],
    ],
  }, {
    words: [['die Küche', 'кухня'], ['die Schürze', 'фартук'], ['die Schüssel', 'миска'], ['das Mehl', 'мука'], ['schütten', 'сыпать, лить'], ['rühren', 'мешать'], ['der Teig', 'тесто'], ['backen', 'печь'], ['zuschauen', 'смотреть, наблюдать'], ['der Backofen', 'духовка'], ['der Enkel', 'внук']],
    ex: ['Das Bild zeigt eine Familie in der Küche.', 'Ich sehe eine Frau, einen Mann und einen Jungen. Sie stehen an einem Tisch in der Küche.', 'Der Mann schüttet Mehl in eine Schüssel. Die Frau rührt, und der Junge schaut zu.', 'Alle drei tragen weiße Schürzen. Auf dem Tisch stehen blaue Schüsseln. Im Hintergrund sieht man ein Fenster und einen Kühlschrank.', 'Ich glaube, dass sie einen Kuchen backen. Vielleicht sind das die Großeltern mit ihrem Enkel.', 'Ich koche gern, vor allem am Wochenende. Oft mache ich eine Suppe oder Nudeln mit Gemüse.'],
  }),
  bild(2, {
    img: 'sport.jpg', topic: 'Thema: Sport und Gesundheit',
    pic: 'Auf einem Weg im Wald. Zwei Frauen und ein Mann joggen nebeneinander. Der Mann läuft in der Mitte und hat einen großen weißen Hund an der Leine. Die Frau links trägt ein rosa Top und eine schwarze Sporthose, die Frau rechts ein weißes Top und eine schwarze Hose. Der Mann trägt ein blaues Sportshirt und eine kurze Hose. Alle drei lächeln. Die Bäume haben noch keine Blätter, die Sonne scheint.',
    ask: ['Machen Sie Sport? Was tun Sie für Ihre Gesundheit?', 'Welche Sportarten sind in Ihrem Heimatland beliebt?'],
    sample: [
      ['f1', 'Auf dem Bild sehe ich drei Personen, die zusammen joggen. Sie laufen auf einem Weg im Wald. In der Mitte läuft ein junger Mann, er hat einen großen weißen Hund an der Leine. Links und rechts laufen zwei Frauen. Die Frau links trägt ein rosa Top, die Frau rechts ein weißes. Alle drei lächeln, sie haben gute Laune. Die Bäume haben noch keine Blätter, aber die Sonne scheint. Ich glaube, es ist Frühling. Vielleicht sind sie Freunde und laufen jeden Samstag zusammen.'],
      ['m1', 'Machen Sie Sport? Was tun Sie für Ihre Gesundheit?'],
      ['f1', 'Ich mache leider nicht viel Sport, weil ich wenig Zeit habe. Aber ich gehe jeden Tag zu Fuß zur Arbeit, das sind dreißig Minuten. Am Wochenende fahre ich mit meinem Mann Fahrrad. Außerdem versuche ich, viel Obst und Gemüse zu essen und früh ins Bett zu gehen.'],
      ['m1', 'Welche Sportarten sind in Ihrem Heimatland beliebt?'],
      ['f1', 'In Brasilien ist Fußball am beliebtesten, fast alle Kinder spielen auf der Straße oder am Strand. Viele Leute spielen auch Volleyball. Joggen im Wald ist bei uns nicht so normal wie in Deutschland, weil es oft zu heiß ist.'],
    ],
  }, {
    words: [['joggen', 'бегать трусцой'], ['der Weg', 'дорожка'], ['der Wald', 'лес'], ['der Hund', 'собака'], ['die Leine', 'поводок'], ['an der Leine haben', 'держать на поводке'], ['das Top', 'топ, майка'], ['die Sportschuhe', 'кроссовки'], ['lächeln', 'улыбаться'], ['gute Laune haben', 'быть в хорошем настроении'], ['sich fit halten', 'держать себя в форме']],
    ex: ['Auf dem Bild sehe ich drei Personen beim Sport.', 'Ich sehe zwei Frauen und einen Mann. Sie sind auf einem Weg im Wald.', 'Sie joggen zusammen. Der Mann hat einen Hund an der Leine.', 'Die Frau links trägt ein rosa Top. Der Hund ist groß und weiß. Die Bäume haben keine Blätter, aber die Sonne scheint.', 'Ich glaube, dass sie Freunde sind. Wahrscheinlich laufen sie jede Woche zusammen.', 'Ich mache nicht viel Sport, aber ich gehe jeden Tag zu Fuß zur Arbeit. Am Wochenende fahre ich Fahrrad.'],
  }),
  bild(3, {
    img: 'feier.jpg', topic: 'Thema: Feste und Feiern',
    pic: 'Ein Kindergeburtstag zu Hause. An einem Holztisch sitzen eine Frau mit langen Zöpfen und weißem Pullover, ein kleiner Junge mit Locken und ein Mann mit Brille und Bart im roten T-Shirt. Hinter ihnen steht ein Mädchen mit Brille und gelbem Pullover. Alle tragen bunte Partyhüte. Der Junge bläst die Kerzen auf dem Kuchen aus, die Frau klatscht und lächelt. Im Hintergrund sieht man Luftballons, einen großen Spiegel und eine Lampe.',
    ask: ['Wie feiern Sie Ihren Geburtstag?', 'Welches Fest ist in Ihrem Heimatland besonders wichtig?'],
    sample: [
      ['m1', 'Auf dem Bild sehe ich eine Familie, die einen Geburtstag feiert. Vier Personen sind an einem Tisch aus Holz. In der Mitte sitzt ein kleiner Junge mit Locken, er bläst gerade die Kerzen auf dem Kuchen aus. Links sitzt eine Frau im weißen Pullover, sie klatscht und lächelt. Rechts sitzt ein Mann mit Brille und Bart. Hinten steht noch ein Mädchen mit einem gelben Pullover. Alle tragen bunte Partyhüte, und im Hintergrund hängen Luftballons. Ich glaube, der Junge wird heute vier oder fünf Jahre alt.'],
      ['f1', 'Wie feiern Sie Ihren Geburtstag?'],
      ['m1', 'Ich feiere meinen Geburtstag meistens klein, nur mit meiner Familie und zwei oder drei Freunden. Meine Frau backt einen Kuchen, und abends gehen wir zusammen essen. Eine große Party mache ich nicht, weil das viel Arbeit ist. Nur zu meinem vierzigsten Geburtstag habe ich viele Gäste eingeladen.'],
      ['f1', 'Welches Fest ist in Ihrem Heimatland besonders wichtig?'],
      ['m1', 'In Syrien ist das Zuckerfest am Ende des Ramadan sehr wichtig. Die ganze Familie trifft sich, es gibt viel Süßes, und die Kinder bekommen neue Kleidung und ein bisschen Geld. Hier in Deutschland feiern wir es auch, aber leider ohne die Großeltern.'],
    ],
  }, {
    words: [['der Geburtstag', 'день рождения'], ['feiern', 'праздновать'], ['der Kuchen', 'торт, пирог'], ['die Kerze', 'свеча'], ['die Kerzen ausblasen', 'задувать свечи'], ['der Partyhut', 'праздничный колпак'], ['der Luftballon', 'воздушный шар'], ['klatschen', 'хлопать'], ['die Locken', 'кудри'], ['der Spiegel', 'зеркало'], ['sich freuen', 'радоваться']],
    ex: ['Das Bild zeigt einen Kindergeburtstag.', 'Ich sehe eine Frau, einen Mann, ein Mädchen und einen kleinen Jungen. Sie sind zu Hause am Tisch.', 'Der Junge bläst die Kerzen auf dem Kuchen aus. Die Frau klatscht, und der Mann schaut zu.', 'Alle tragen bunte Partyhüte. Der Mann hat eine Brille und einen Bart. Im Hintergrund sieht man Luftballons und einen Spiegel.', 'Ich glaube, dass der Junge heute Geburtstag hat. Wahrscheinlich bekommt er gleich seine Geschenke.', 'Ich feiere meinen Geburtstag mit meiner Familie und ein paar Freunden. Wir essen Kuchen und gehen abends ins Restaurant.'],
  }),
  bild(4, {
    img: 'bahnhof.jpg', topic: 'Thema: Reisen',
    pic: 'Auf einem Bahnsteig an einem sonnigen Tag. Im Hintergrund steht ein grüner Zug mit einem roten und weißen Streifen. Mehrere Menschen warten. Vorne sitzt eine Frau mit einem bunten Tuch auf dem Boden. In der Mitte steht ein Junge in einem blauen Pullover. Rechts sitzt ein Mann mit einem Baby auf dem Schoß, neben ihm liegen große blaue Taschen. Links geht ein Mann, der ein kleines Kind auf dem Arm trägt. Ganz rechts steht ein Fahrrad.',
    ask: ['Wie reisen Sie am liebsten? Warum?', 'Wie reisen die Menschen in Ihrem Heimatland?'],
    sample: [
      ['f1', 'Auf dem Bild sehe ich einen Bahnhof. Im Hintergrund steht ein langer grüner Zug. Auf dem Bahnsteig warten mehrere Menschen. Vorne sitzt eine Frau mit einem bunten Tuch auf dem Boden. In der Mitte steht ein Junge in einem blauen Pullover. Rechts sitzt ein Mann mit einem Baby, neben ihm liegen große blaue Taschen. Links trägt ein Mann ein kleines Kind auf dem Arm. Die Sonne scheint, es ist warm. Ich glaube, die Leute warten schon lange auf ihren Zug. Vielleicht fahren sie zu ihrer Familie.'],
      ['m1', 'Wie reisen Sie am liebsten? Warum?'],
      ['f1', 'Ich reise am liebsten mit dem Zug, weil ich dort lesen oder schlafen kann. Mit dem Auto ist es anstrengend, und ich habe auch keinen Führerschein. Nur in den Urlaub fliege ich, weil der Weg in meine Heimat sehr weit ist. Leider sind die Züge in Deutschland manchmal zu spät.'],
      ['m1', 'Wie reisen die Menschen in Ihrem Heimatland?'],
      ['f1', 'In Indien fahren sehr viele Menschen mit dem Zug, weil die Tickets billig sind. Die Züge sind oft sehr voll, und eine Reise kann einen ganzen Tag dauern. In den Städten nimmt man meistens den Bus oder ein Motorrad. Ein Auto haben nicht so viele Familien.'],
    ],
  }, {
    words: [['der Bahnhof', 'вокзал'], ['der Bahnsteig', 'платформа'], ['der Zug', 'поезд'], ['warten auf', 'ждать (кого, что)'], ['das Gepäck', 'багаж'], ['die Tasche', 'сумка'], ['auf dem Boden sitzen', 'сидеть на полу'], ['das Tuch', 'платок, шаль'], ['auf dem Arm tragen', 'нести на руках'], ['auf dem Schoß', 'на коленях'], ['abfahren', 'отправляться']],
    ex: ['Das Foto ist auf einem Bahnhof gemacht.', 'Ich sehe mehrere Menschen: Frauen, Männer und Kinder. Sie sind auf dem Bahnsteig.', 'Die Leute warten auf den Zug. Eine Frau sitzt auf dem Boden, ein Mann hält ein Baby.', 'Im Hintergrund steht ein grüner Zug. Rechts liegen große blaue Taschen, und daneben steht ein Fahrrad. Die Sonne scheint.', 'Ich glaube, dass sie schon lange warten. Vielleicht fahren sie zu ihrer Familie.', 'Ich reise am liebsten mit dem Zug, weil ich dort lesen kann. In den Urlaub fliege ich.'],
  }),
  bild(5, {
    img: 'lernen.jpg', topic: 'Thema: Schule und Lernen',
    pic: 'In einer Küche. Ein Mädchen mit dunklen Haaren und weißer Bluse sitzt an einem Holztisch und macht Hausaufgaben. Vor ihr liegen ein offenes Buch, Hefte und ein buntes Mäppchen. Neben ihr steht ihr Vater in einem braunen Pullover, er stützt sich auf den Tisch und lächelt sie an. Das Mädchen schaut zu ihm hoch. Auf dem Tisch stehen ein Glas Orangensaft und eine Schale mit Obst. Links sieht man einen weißen Herd und eine große grüne Pflanze.',
    ask: ['Wie haben Sie als Kind gelernt? Wer hat Ihnen geholfen?', 'Wie ist die Schule in Ihrem Heimatland? Was ist anders als in Deutschland?'],
    sample: [
      ['m1', 'Auf dem Bild sehe ich einen Vater und seine Tochter. Sie sind zu Hause in der Küche. Das Mädchen sitzt am Tisch und macht Hausaufgaben. Vor ihr liegen ein Buch und ein Heft. Der Vater steht neben ihr, er trägt einen braunen Pullover und lächelt. Das Mädchen schaut zu ihm hoch, ich glaube, sie hat eine Frage. Auf dem Tisch stehen ein Glas Orangensaft und eine Schale mit Obst. Links sieht man eine große Pflanze. Die Situation ist ruhig und freundlich. Der Vater hilft wahrscheinlich jeden Tag.'],
      ['f1', 'Wie haben Sie als Kind gelernt? Wer hat Ihnen geholfen?'],
      ['m1', 'Als Kind habe ich meine Hausaufgaben immer am Küchentisch gemacht, genau wie das Mädchen auf dem Bild. Meine Mutter hat mir bei Mathematik geholfen, weil sie Buchhalterin war. Mein Vater hatte wenig Zeit, er hat viel gearbeitet. Später habe ich oft mit einem Freund zusammen gelernt.'],
      ['f1', 'Wie ist die Schule in Ihrem Heimatland? Was ist anders als in Deutschland?'],
      ['m1', 'In Vietnam ist die Schule sehr streng. Die Kinder haben viele Stunden Unterricht und danach noch viele Hausaufgaben. Alle tragen eine Uniform. In Deutschland ist die Schule freier, die Kinder dürfen mehr fragen und diskutieren. Das finde ich gut.'],
    ],
  }, {
    words: [['die Hausaufgaben machen', 'делать уроки'], ['das Heft', 'тетрадь'], ['das Mäppchen', 'пенал'], ['helfen bei', 'помогать с (чем)'], ['erklären', 'объяснять'], ['die Tochter', 'дочь'], ['hochschauen', 'смотреть вверх'], ['der Orangensaft', 'апельсиновый сок'], ['die Schale', 'миска, чаша'], ['die Pflanze', 'растение'], ['der Herd', 'плита']],
    ex: ['Das Bild zeigt einen Vater und seine Tochter bei den Hausaufgaben.', 'Ich sehe einen Mann und ein Mädchen. Sie sind zu Hause in der Küche.', 'Das Mädchen macht Hausaufgaben. Der Vater steht neben ihr und hilft.', 'Der Vater trägt einen braunen Pullover. Auf dem Tisch liegen Bücher, und es steht ein Glas Orangensaft da. Links sieht man eine große Pflanze.', 'Ich glaube, dass das Mädchen eine Frage hat. Wahrscheinlich erklärt der Vater gleich die Aufgabe.', 'Als Kind habe ich am Küchentisch gelernt. Meine Mutter hat mir bei Mathematik geholfen.'],
  }),
  bild(6, {
    img: 'markt.jpg', topic: 'Thema: Auf dem Markt',
    pic: 'An einem Marktstand mit sehr viel Obst und Gemüse: Äpfel, Tomaten, Paprika, Blumenkohl, Pilze, Zwiebeln. Überall stehen kleine weiße Preisschilder. Die Verkäuferin trägt ein gestreiftes T-Shirt und eine blaue Schürze, sie reicht einer Kundin eine helle Stofftasche über den Stand. Die Kundin trägt ein schwarzes T-Shirt und einen braunen Rock. Beide lächeln. Links steht eine zweite Frau mit blonden Haaren und wartet. Rechts im Hintergrund steht noch eine Person.',
    ask: ['Kaufen Sie lieber auf dem Markt oder im Supermarkt? Warum?', 'Gibt es in Ihrem Heimatland viele Märkte? Was kauft man dort?'],
    sample: [
      ['f1', 'Auf dem Bild sehe ich einen Markt. Im Vordergrund ist ein Stand mit sehr viel Obst und Gemüse, zum Beispiel Äpfel, Tomaten und Pilze. Überall stehen kleine Preisschilder. Hinter dem Stand steht die Verkäuferin, sie trägt ein gestreiftes T-Shirt und eine blaue Schürze. Sie gibt einer Kundin eine Stofftasche. Die Kundin trägt ein schwarzes T-Shirt und einen braunen Rock. Beide lächeln. Links wartet noch eine Frau mit blonden Haaren. Ich glaube, die Kundin kauft hier jede Woche ein und kennt die Verkäuferin gut.'],
      ['m1', 'Kaufen Sie lieber auf dem Markt oder im Supermarkt? Warum?'],
      ['f1', 'Normalerweise kaufe ich im Supermarkt ein, weil er billiger ist und bis abends geöffnet hat. Aber am Samstag gehe ich gern auf den Markt in meinem Stadtteil. Dort ist das Gemüse frischer, und man kann mit den Verkäufern sprechen. Das ist auch eine gute Übung für mein Deutsch.'],
      ['m1', 'Gibt es in Ihrem Heimatland viele Märkte? Was kauft man dort?'],
      ['f1', 'Ja, in Marokko gibt es in jeder Stadt einen großen Markt. Dort kauft man fast alles: Gemüse, Fleisch, Gewürze, aber auch Kleidung und Teppiche. Man muss immer über den Preis sprechen, das gehört dazu. In Deutschland sind die Preise fest, das war am Anfang neu für mich.'],
    ],
  }, {
    words: [['der Markt', 'рынок'], ['der Stand', 'прилавок, палатка'], ['das Obst', 'фрукты'], ['das Gemüse', 'овощи'], ['die Verkäuferin', 'продавщица'], ['die Kundin', 'покупательница'], ['das Preisschild', 'ценник'], ['die Stofftasche', 'тканевая сумка'], ['reichen', 'подавать, протягивать'], ['frisch', 'свежий'], ['die Pilze', 'грибы']],
    ex: ['Das Bild zeigt einen Stand auf dem Markt.', 'Ich sehe eine Verkäuferin und zwei Kundinnen. Sie sind an einem Stand mit Obst und Gemüse.', 'Die Verkäuferin gibt einer Kundin eine Tasche. Eine andere Frau wartet.', 'Die Verkäuferin trägt ein gestreiftes T-Shirt und eine blaue Schürze. Im Vordergrund liegen Äpfel, Tomaten und Pilze. Überall stehen Preisschilder.', 'Ich glaube, dass die Kundin oft hier einkauft. Wahrscheinlich kennt sie die Verkäuferin gut.', 'Ich kaufe meistens im Supermarkt ein, weil er billiger ist. Am Samstag gehe ich aber gern auf den Markt.'],
  }),
  bild(7, {
    img: 'park.jpg', topic: 'Thema: Freunde und Freizeit',
    pic: 'Ein Picknick im Park unter hohen Bäumen. Fünf junge Leute sitzen zusammen: zwei Männer und drei Frauen. Vier sitzen auf einer rot-weiß karierten Decke, der Mann rechts sitzt auf einem Campingstuhl und trägt ein blaues Hemd. Die Frau in der Mitte trägt ein hellblaues Kopftuch und hält ein gelbes Stofftier. Die Frau links neben ihr hält einen Apfel in der Hand. Auf der Decke stehen ein Korb mit Obst, Getränke und eine Vase mit gelben Blumen. Im Hintergrund hängen bunte Fähnchen.',
    ask: ['Was machen Sie gern mit Ihren Freunden?', 'Wie verbringen die Menschen in Ihrem Heimatland ihre Freizeit?'],
    sample: [
      ['m1', 'Auf dem Bild sehe ich fünf junge Leute, die im Park ein Picknick machen. Vier sitzen auf einer rot-weißen Decke, ein Mann sitzt rechts auf einem Stuhl. In der Mitte sitzt eine Frau mit einem hellblauen Kopftuch, sie hält ein gelbes Stofftier. Die Frau neben ihr hat einen Apfel in der Hand. Auf der Decke stehen ein Korb mit Obst, Getränke und gelbe Blumen. Im Hintergrund sieht man hohe Bäume und bunte Fähnchen. Ich glaube, sie feiern etwas, vielleicht einen Geburtstag. Alle sehen fröhlich aus.'],
      ['f1', 'Was machen Sie gern mit Ihren Freunden?'],
      ['m1', 'Ich habe hier noch nicht so viele Freunde, aber mit zwei Kollegen treffe ich mich oft am Wochenende. Im Sommer grillen wir im Park oder spielen Fußball. Im Winter gehen wir ins Kino oder kochen zusammen. Mit meinen Freunden in der Heimat telefoniere ich jede Woche.'],
      ['f1', 'Wie verbringen die Menschen in Ihrem Heimatland ihre Freizeit?'],
      ['m1', 'In Georgien verbringen die Menschen ihre Freizeit meistens mit der Familie und den Nachbarn. Man sitzt lange zusammen am Tisch, isst, trinkt und singt. Am Wochenende fahren viele Leute in die Berge oder ans Meer. Vereine wie in Deutschland gibt es bei uns nicht so oft.'],
    ],
  }, {
    words: [['das Picknick', 'пикник'], ['die Decke', 'плед, покрывало'], ['kariert', 'в клетку'], ['der Korb', 'корзина'], ['das Stofftier', 'мягкая игрушка'], ['das Kopftuch', 'платок'], ['der Campingstuhl', 'складной стул'], ['die Fähnchen', 'флажки'], ['die Getränke', 'напитки'], ['fröhlich', 'весёлый'], ['Zeit verbringen', 'проводить время']],
    ex: ['Das Bild zeigt ein Picknick im Park.', 'Ich sehe fünf junge Leute: drei Frauen und zwei Männer. Sie sitzen im Park unter hohen Bäumen.', 'Sie machen ein Picknick. Eine Frau hält ein Stofftier, eine andere hält einen Apfel.', 'Die Decke ist rot und weiß. In der Mitte stehen ein Korb mit Obst und gelbe Blumen. Der Mann rechts sitzt auf einem Stuhl und trägt ein blaues Hemd.', 'Ich glaube, dass sie etwas feiern. Vielleicht hat eine Freundin Geburtstag.', 'Mit meinen Freunden grille ich im Sommer im Park. Im Winter gehen wir ins Kino oder kochen zusammen.'],
  }),
  bild(8, {
    img: 'handy.jpg', topic: 'Thema: Handy und Internet',
    pic: 'Im Wohnzimmer auf einem hellen Sofa. Ein Vater und drei Kinder sitzen nebeneinander, und jeder schaut auf sein Handy. Der Vater sitzt in der Mitte, er hat einen Bart und trägt ein gestreiftes Hemd, auf seinen Knien liegen Papiere. Links sitzt ein größerer Junge in einem roten T-Shirt, neben ihm ein kleiner Junge. Rechts sitzt ein Mädchen mit langen dunklen Haaren. Niemand spricht, niemand schaut die anderen an. An der Wand hängt ein Bild.',
    ask: ['Wofür benutzen Sie Ihr Handy? Wie viel Zeit verbringen Sie damit?', 'Sollten Kinder ein eigenes Handy haben? Was denken Sie?'],
    sample: [
      ['f1', 'Auf dem Bild sehe ich eine Familie im Wohnzimmer. Ein Vater und drei Kinder sitzen zusammen auf dem Sofa. Der Vater sitzt in der Mitte, er hat einen Bart und trägt ein gestreiftes Hemd. Links sitzen zwei Jungen, rechts sitzt ein Mädchen mit langen dunklen Haaren. Jeder hat ein Handy in der Hand und schaut darauf. Auf den Knien vom Vater liegen noch Papiere, vielleicht arbeitet er. Niemand spricht. Ich finde das ein bisschen traurig, weil sie zusammen sind, aber jeder ist allein mit seinem Handy.'],
      ['m1', 'Wofür benutzen Sie Ihr Handy? Wie viel Zeit verbringen Sie damit?'],
      ['f1', 'Ich benutze mein Handy für fast alles. Ich telefoniere mit meiner Familie in der Heimat, schreibe Nachrichten und lerne mit einer App Deutsch. Außerdem brauche ich es für den Fahrplan und für die Bank. Ich glaube, ich verbringe drei Stunden am Tag damit. Das ist zu viel.'],
      ['m1', 'Sollten Kinder ein eigenes Handy haben? Was denken Sie?'],
      ['f1', 'Ich denke, kleine Kinder brauchen kein eigenes Handy. Sie sollen draußen spielen und Bücher lesen. Ab zehn oder elf Jahren ist ein Handy in Ordnung, weil die Kinder dann allein zur Schule fahren. Aber die Eltern müssen Regeln machen, zum Beispiel kein Handy beim Essen.'],
    ],
  }, {
    words: [['das Handy', 'мобильный телефон'], ['das Sofa', 'диван'], ['das Wohnzimmer', 'гостиная'], ['nebeneinander', 'рядом друг с другом'], ['auf das Handy schauen', 'смотреть в телефон'], ['der Bart', 'борода'], ['gestreift', 'в полоску'], ['die Papiere', 'бумаги'], ['Nachrichten schreiben', 'писать сообщения'], ['niemand', 'никто'], ['die Regel', 'правило']],
    ex: ['Das Bild zeigt eine Familie mit Handys.', 'Ich sehe einen Vater und drei Kinder. Sie sitzen im Wohnzimmer auf dem Sofa.', 'Alle schauen auf ihr Handy. Niemand spricht.', 'Der Vater hat einen Bart und trägt ein gestreiftes Hemd. Auf seinen Knien liegen Papiere. Der Junge links trägt ein rotes T-Shirt.', 'Ich glaube, dass der Vater arbeitet. Wahrscheinlich spielen die Kinder oder sehen Videos.', 'Ich benutze mein Handy zum Telefonieren und zum Deutschlernen. Ich verbringe ungefähr drei Stunden am Tag damit.'],
  }),
];
