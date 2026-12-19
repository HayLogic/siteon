-- Run after seed-tenant-demos.sql, against a test database.
begin;

create temporary table editorial_demo_pages (industry text, name text, slug text, blocks jsonb) on commit drop;
insert into editorial_demo_pages values
('beauty','Լուսե','', '[
  {"id":"hero","type":"hero","enabled":true,"content":{"title":"Գեղեցկություն","titleAccent":"ձեր ռիթմով","brandSubtitle":"ԳԵՂԵՑԿՈՒԹՅԱՆ ՍՐԱՀ","eyebrow":"ԳԵՂԵՑԿՈՒԹՅԱՆ ՍՐԱՀ · ԵՐԵՎԱՆ","text":"Վարսահարդարում և եղունգների խնամք՝ հանգիստ միջավայրում։ Ընտրեք ծառայությունը և ամրագրեք ձեզ հարմար ժամը։","cta":"Ամրագրել այց","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/hero.webp","alt":"Վարսահարդարը աշխատում է գեղեցկության սրահում"}}},
  {"id":"gallery","type":"gallery","enabled":true,"content":{"title":"Սրահից պատկերներ","eyebrow":"ԽՆԱՄՔԻ ՄԱՆՐՈՒՔՆԵՐ","items":[{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/about-warm.webp","alt":"Մազերի հարդարում սրահում"},{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/gallery-nails.webp","alt":"Բաց վարդագույն մատնահարդարում"},{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/styling.webp","alt":"Հարդարված ալիքավոր մազեր"},{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/care.webp","alt":"Մազերի լվացում սրահում"}]}},
  {"id":"footer","type":"footer","enabled":true,"content":{"text":"Խնամքի փոքր դադար քաղաքի առօրյայում։ Կայքը ցուցադրական օրինակ է։"}}
]'),
('beauty','Լուսե','services','[
  {"id":"services","type":"services","enabled":true,"content":{"title":"Խնամք՝ ըստ ձեր ցանկության","eyebrow":"ԾԱՌԱՅՈՒԹՅՈՒՆՆԵՐ","items":[
    {"name":"Կտրում և հարդարում","price":"8,000","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/styling.webp","alt":"Ալիքավոր մազերի հարդարում"},"duration":"60 րոպե","description":"Կտրում և թեթև հարդարում՝ ըստ մազերի կառուցվածքի։"},
    {"name":"Դասական մատնահարդարում","price":"6,500","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/manicure.webp","alt":"Մատնահարդարում սրահում"},"duration":"45 րոպե","description":"Եղունգների ձևավորում և նուրբ խնամք։"},
    {"name":"Մազերի խոնավեցնող խնամք","price":"10,000","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/care.webp","alt":"Մազերի խնամք լվացման ընթացքում"},"duration":"50 րոպե","description":"Խնամք չոր մազերի համար՝ առանց ներկման։"}
  ]}},
  {"id":"faq","type":"faq","enabled":true,"content":{"title":"Հաճախ տրվող հարցեր","items":[
    {"question":"Ինչպե՞ս ամրագրել այցը։","answer":"Ընտրեք ծառայությունը և թողեք ձեր տվյալները կապի էջում։"},
    {"question":"Գինը փոխվո՞ւմ է ըստ մազերի երկարության։","answer":"Որոշ ծառայությունների վերջնական արժեքը ճշտվում է խորհրդատվության ժամանակ։"}
  ]}}
]'),
('beauty','Լուսե','about','[
  {"id":"about","type":"about","enabled":true,"content":{"eyebrow":"ՄԵՐ ՄԱՍԻՆ","title":"Պարզ և ուշադիր խնամք","image":{"path":"10000000-0000-4000-8000-000000000002/editorial/beauty/about-warm.webp","alt":"Վարսահարդարը հարդարում է այցելուի մազերը"},"text":"Լուսեն պատկերացնում ենք որպես սրահ, որտեղ խնամքի ընտրությունը սկսվում է զրույցից։ Նախ պարզում ենք՝ ինչ արդյունք եք ուզում և ինչպես եք նախընտրում խնամել մազերն առօրյայում։\n\nՍրահի այս ցուցադրական կայքը ցույց է տալիս, թե ինչպես կարող են ծառայությունները, գները և ամրագրումը տեղավորվել մեկ պարզ հարթակում։","featureTitle":"Ժամանակ խորհրդատվության համար","featureText":"Ծառայությունից առաջ քննարկեք ձեր ցանկությունն ու խնամքի տարբերակները։"}}
]'),
('beauty','Լուսե','contact','[
  {"id":"booking","type":"booking","enabled":true,"content":{"title":"Ամրագրեք ձեր այցը","eyebrow":"ԱՄՐԱԳՐՈՒՄ","text":"Գրեք ձեր անունը, հեռախոսահամարը և նախընտրած ծառայությունը։","bandTitle":"Ժամանակ հատկացրեք ձեզ","bandText":"Ընտրեք ծառայությունը և ուղարկեք ամրագրման հայտ։","location":"Երևան, Հայաստան"}},
  {"id":"contacts","type":"contacts","enabled":true,"content":{"title":"Ցուցադրական կոնտակտներ","phone":"+1 202 555 0101","address":"Երևան, Փորձնական պողոտա 1 (ցուցադրական)","hours":"Երկ–Ուրբ՝ 10:00–19:00\nՇաբաթ՝ 11:00–17:00"}}
]'),
('dental','Արձագիծ','','[
  {
    "id": "hero",
    "type": "hero",
    "enabled": true,
    "content": {
      "title": "Ժպիտի խնամք",
      "titleAccent": "հանգիստ քայլերով",
      "brandSubtitle": "Ատամնաբուժական կլինիկա",
      "eyebrow": "Ատամնաբուժական կլինիկա · Երևան",
      "text": "Խորհրդատվություն և բերանի խոռոչի խնամք։ Այցից առաջ կարող եք գրել ձեր հարցերը և ընտրել հարմար ժամը։",
      "cta": "Ամրագրել",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/dental/hero.webp",
        "alt": "Այցելու ատամնաբուժական աշխատասենյակում"
      }
    }
  },
  {
    "id": "gallery",
    "type": "gallery",
    "enabled": true,
    "content": {
      "title": "Մեր առօրյայից",
      "items": [
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/dental/about-interior.webp",
          "alt": "Լուսավոր ատամնաբուժական աշխատասենյակ"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/dental/service-1.webp",
          "alt": "Ստոմատոլոգիական զննում"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/dental/service-2.webp",
          "alt": "Բուժաշխատողը զննում է այցելուի ատամները"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/dental/service-3.webp",
          "alt": "Ատամնաշարի զննում բրեկետներով"
        }
      ]
    }
  },
  {
    "id": "footer",
    "type": "footer",
    "enabled": true,
    "content": {
      "text": "Ատամնաբուժական կլինիկա · Երևան։ Կայքը ցուցադրական օրինակ է։"
    }
  }
]'),
('dental','Արձագիծ','services','[
  {
    "id": "services",
    "type": "services",
    "enabled": true,
    "content": {
      "eyebrow": "Ծառայություններ",
      "title": "Ատամնաբուժական ծառայություններ",
      "items": [
        {
          "name": "Խորհրդատվություն",
          "price": "8,000",
          "duration": "30 րոպե",
          "description": "Զննում և խնամքի տարբերակների քննարկում։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/dental/service-1.webp",
            "alt": "Ստոմատոլոգիական զննում"
          }
        },
        {
          "name": "Բերանի խոռոչի հիգիենա",
          "price": "18,000",
          "duration": "45 րոպե",
          "description": "Մաքրման ընթացքն ընտրվում է զննումից հետո։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/dental/service-2.webp",
            "alt": "Բուժաշխատողը զննում է այցելուի ատամները"
          }
        },
        {
          "name": "Օրթոդոնտիկ խորհրդատվություն",
          "price": "12,000",
          "duration": "40 րոպե",
          "description": "Քննարկեք ատամնաշարի ուղղման հնարավոր տարբերակները։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/dental/service-3.webp",
            "alt": "Ատամնաշարի զննում բրեկետներով"
          }
        }
      ]
    }
  },
  {
    "id": "faq",
    "type": "faq",
    "enabled": true,
    "content": {
      "title": "Հաճախ տրվող հարցեր",
      "items": [
        {
          "question": "Ի՞նչ վերցնել առաջին այցին։",
          "answer": "Եթե ունեք նախորդ հետազոտությունների արդյունքներ, կարող եք բերել դրանք։"
        }
      ]
    }
  }
]'),
('dental','Արձագիծ','about','[
  {
    "id": "about",
    "type": "about",
    "enabled": true,
    "content": {
      "eyebrow": "Մեր մասին",
      "title": "Այց, որը սկսվում է զրույցից",
      "text": "Առաջին հանդիպմանը խոսում ենք ձեզ անհանգստացնող հարցերի մասին և բացատրում զննման ընթացքը։ Հաջորդ քայլերն ու արժեքը քննարկվում են անհատապես։",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/dental/about-interior.webp",
        "alt": "Լուսավոր ատամնաբուժական աշխատասենյակ"
      },
      "featureTitle": "Հարցերի համար ժամանակ",
      "featureText": "Դուք կարող եք նախօրոք գրել ձեր հարցերը՝ այցին ավելի պատրաստ ներկայանալու համար։"
    }
  }
]'),
('dental','Արձագիծ','contact','[
  {
    "id": "booking",
    "type": "booking",
    "enabled": true,
    "content": {
      "eyebrow": "Ամրագրում",
      "title": "Ուղարկեք հայտ",
      "text": "Թողեք ձեր կոնտակտը և նախընտրած ժամը։",
      "bandTitle": "Պայմանավորվեք խորհրդատվության համար",
      "bandText": "Թողեք ձեր կոնտակտը և նախընտրած ժամը։",
      "location": "Երևան, Հայաստան"
    }
  },
  {
    "id": "contacts",
    "type": "contacts",
    "enabled": true,
    "content": {
      "title": "Ցուցադրական կոնտակտներ",
      "phone": "+1 202 555 0102",
      "address": "Երևան, Օրինակելի փողոց 2 (ցուցադրական)",
      "hours": "Երկ–Ուրբ՝ 09:00–18:00"
    }
  }
]'),
('restaurant','Տաք Սեղան','','[
  {
    "id": "hero",
    "type": "hero",
    "enabled": true,
    "content": {
      "title": "Հավաքվենք",
      "titleAccent": "մեկ սեղանի շուրջ",
      "brandSubtitle": "Ռեստորան և սրճարան",
      "eyebrow": "Ռեստորան և սրճարան · Երևան",
      "text": "Սեզոնային ուտեստներ և դանդաղ ընթրիք՝ ընկերների ու ընտանիքի հետ։ Դիտեք ճաշացանկը կամ ամրագրեք սեղան։",
      "cta": "Ամրագրել",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/hero.webp",
        "alt": "Ռեստորանի սեղաններ և աթոռներ"
      }
    }
  },
  {
    "id": "gallery",
    "type": "gallery",
    "enabled": true,
    "content": {
      "title": "Մեր առօրյայից",
      "items": [
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/about.webp",
          "alt": "Խոհարարը պատրաստում է ուտեստը"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/service-1.webp",
          "alt": "Թարմ բանջարեղենային աղցան"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/service-2.webp",
          "alt": "Պաստա լոլիկով և ռեհանով"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/service-3.webp",
          "alt": "Սթեյք սոուսով"
        }
      ]
    }
  },
  {
    "id": "footer",
    "type": "footer",
    "enabled": true,
    "content": {
      "text": "Ռեստորան և սրճարան · Երևան։ Կայքը ցուցադրական օրինակ է։"
    }
  }
]'),
('restaurant','Տաք Սեղան','services','[
  {
    "id": "services",
    "type": "services",
    "enabled": true,
    "content": {
      "eyebrow": "Ծառայություններ",
      "title": "Այսօրվա ճաշացանկից",
      "items": [
        {
          "name": "Բանջարեղենային աղցան",
          "price": "3,200",
          "duration": "15 րոպե",
          "description": "Թարմ բանջարեղեն, կանաչի և ձիթապտղի յուղ։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/service-1.webp",
            "alt": "Թարմ բանջարեղենային աղցան"
          }
        },
        {
          "name": "Պաստա լոլիկով և ռեհանով",
          "price": "4,500",
          "duration": "25 րոպե",
          "description": "Պաստա՝ լոլիկի սոուսով և թարմ ռեհանով։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/service-2.webp",
            "alt": "Պաստա լոլիկով և ռեհանով"
          }
        },
        {
          "name": "Տավարի սթեյք",
          "price": "8,900",
          "duration": "35 րոպե",
          "description": "Տավարի միս՝ սոուսով։ Պատրաստման աստիճանը նշեք պատվիրելիս։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/service-3.webp",
            "alt": "Սթեյք սոուսով"
          }
        }
      ]
    }
  },
  {
    "id": "faq",
    "type": "faq",
    "enabled": true,
    "content": {
      "title": "Հաճախ տրվող հարցեր",
      "items": [
        {
          "question": "Հնարավո՞ր է ամրագրել խմբի համար։",
          "answer": "Այո, հայտում նշեք հյուրերի թիվը և ժամանման ժամը։"
        }
      ]
    }
  }
]'),
('restaurant','Տաք Սեղան','about','[
  {
    "id": "about",
    "type": "about",
    "enabled": true,
    "content": {
      "eyebrow": "Մեր մասին",
      "title": "Համեր՝ կիսելու համար",
      "text": "Ճաշացանկում տեղ են գտնում ինչպես թեթև ուտեստները, այնպես էլ երկար ընթրիքի համար հարմար տարբերակները։ Սեղան ամրագրելիս կարող եք նշել հյուրերի թիվն ու սննդային նախընտրությունները։",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/restaurant/about.webp",
        "alt": "Խոհարարը պատրաստում է ուտեստը"
      },
      "featureTitle": "Ճաշացանկի բաղադրիչներ",
      "featureText": "Ալերգիայի կամ սննդակարգի դեպքում նախապես հարցրեք բաղադրիչների մասին։"
    }
  }
]'),
('restaurant','Տաք Սեղան','contact','[
  {
    "id": "booking",
    "type": "booking",
    "enabled": true,
    "content": {
      "eyebrow": "Ամրագրում",
      "title": "Ուղարկեք հայտ",
      "text": "Նշեք հյուրերի թիվը և ձեզ հարմար ժամը։",
      "bandTitle": "Սեղան պահեք ձեր երեկոյի համար",
      "bandText": "Նշեք հյուրերի թիվը և ձեզ հարմար ժամը։",
      "location": "Երևան, Հայաստան"
    }
  },
  {
    "id": "contacts",
    "type": "contacts",
    "enabled": true,
    "content": {
      "title": "Ցուցադրական կոնտակտներ",
      "phone": "+1 202 555 0103",
      "address": "Երևան, Ցուցադրական նրբանցք 3 (ցուցադրական)",
      "hours": "Ամեն օր՝ 12:00–22:00"
    }
  }
]'),
('auto','Ճանապարհ','','[
  {
    "id": "hero",
    "type": "hero",
    "enabled": true,
    "content": {
      "title": "Մեքենան պատրաստ",
      "titleAccent": "հաջորդ ճանապարհին",
      "brandSubtitle": "Ավտոսպասարկում",
      "eyebrow": "Ավտոսպասարկում · Երևան",
      "text": "Ախտորոշում և պարբերական սպասարկում։ Գրեք մեքենայի մակնիշը և խնդրի նկարագրությունը՝ այց պայմանավորելու համար։",
      "cta": "Ամրագրել",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/auto/hero.webp",
        "alt": "Մեխանիկը աշխատում է մեքենայի կողքին"
      }
    }
  },
  {
    "id": "gallery",
    "type": "gallery",
    "enabled": true,
    "content": {
      "title": "Մեր առօրյայից",
      "items": [
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/auto/about.webp",
          "alt": "Մեքենան սպասարկման արհեստանոցում"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/auto/service-1.webp",
          "alt": "Մեխանիկը զննում է շարժիչը"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/auto/service-2.webp",
          "alt": "Մեխանիկի գործիքները արհեստանոցում"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/auto/service-3.webp",
          "alt": "Մեքենայի անվադողի սպասարկում"
        }
      ]
    }
  },
  {
    "id": "footer",
    "type": "footer",
    "enabled": true,
    "content": {
      "text": "Ավտոսպասարկում · Երևան։ Կայքը ցուցադրական օրինակ է։"
    }
  }
]'),
('auto','Ճանապարհ','services','[
  {
    "id": "services",
    "type": "services",
    "enabled": true,
    "content": {
      "eyebrow": "Ծառայություններ",
      "title": "Սպասարկման ծառայություններ",
      "items": [
        {
          "name": "Համակարգչային ախտորոշում",
          "price": "10,000",
          "duration": "40 րոպե",
          "description": "Սխալի կոդերի ստուգում և նախնական զննում։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/auto/service-1.webp",
            "alt": "Մեխանիկը զննում է շարժիչը"
          }
        },
        {
          "name": "Յուղի փոխարինում",
          "price": "7,000",
          "duration": "45 րոպե",
          "description": "Աշխատանքի արժեքը նշված է առանձին, նյութերը՝ ըստ մեքենայի։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/auto/service-2.webp",
            "alt": "Մեխանիկի գործիքները արհեստանոցում"
          }
        },
        {
          "name": "Անիվների ստուգում",
          "price": "5,000",
          "duration": "30 րոպե",
          "description": "Անվադողերի վիճակի և ճնշման ստուգում։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/auto/service-3.webp",
            "alt": "Մեքենայի անվադողի սպասարկում"
          }
        }
      ]
    }
  },
  {
    "id": "faq",
    "type": "faq",
    "enabled": true,
    "content": {
      "title": "Հաճախ տրվող հարցեր",
      "items": [
        {
          "question": "Ի՞նչ տվյալներ նշել հայտում։",
          "answer": "Նշեք մակնիշը, մոդելը, տարեթիվը և այն ախտանիշը, որը նկատել եք։"
        }
      ]
    }
  }
]'),
('auto','Ճանապարհ','about','[
  {
    "id": "about",
    "type": "about",
    "enabled": true,
    "content": {
      "eyebrow": "Մեր մասին",
      "title": "Սպասարկում՝ հստակ քայլերով",
      "text": "Սկզբում լսում ենք, թե երբ և ինչ պայմաններում է նկատվում խնդիրը։ Զննումից հետո քննարկում ենք անհրաժեշտ աշխատանքն ու արժեքը, ապա պայմանավորվում հաջորդ քայլերի մասին։",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/auto/about.webp",
        "alt": "Մեքենան սպասարկման արհեստանոցում"
      },
      "featureTitle": "Աշխատանքից առաջ համաձայնեցում",
      "featureText": "Լրացուցիչ աշխատանքների դեպքում նախ ճշտվում են ծավալն ու գինը։"
    }
  }
]'),
('auto','Ճանապարհ','contact','[
  {
    "id": "booking",
    "type": "booking",
    "enabled": true,
    "content": {
      "eyebrow": "Ամրագրում",
      "title": "Ուղարկեք հայտ",
      "text": "Կարճ նկարագրեք մեքենայի խնդիրը։",
      "bandTitle": "Ամրագրեք սպասարկման ժամը",
      "bandText": "Կարճ նկարագրեք մեքենայի խնդիրը։",
      "location": "Երևան, Հայաստան"
    }
  },
  {
    "id": "contacts",
    "type": "contacts",
    "enabled": true,
    "content": {
      "title": "Ցուցադրական կոնտակտներ",
      "phone": "+1 202 555 0104",
      "address": "Երևան, Փորձնական ճանապարհ 4 (ցուցադրական)",
      "hours": "Երկ–Ուրբ՝ 09:00–19:00\nՇաբաթ՝ 10:00–16:00"
    }
  }
]'),
('education','Բաց Դաս','','[
  {
    "id": "hero",
    "type": "hero",
    "enabled": true,
    "content": {
      "title": "Սովորել",
      "titleAccent": "հարցերից սկսելով",
      "brandSubtitle": "Ուսումնական կենտրոն",
      "eyebrow": "Ուսումնական կենտրոն · Երևան",
      "text": "Փոքր խմբերով դասընթացներ և անհատական պարապմունքներ։ Գտեք ձեր նպատակին ու ժամանակացույցին համապատասխան ձևաչափը։",
      "cta": "Ամրագրել",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/education/hero.webp",
        "alt": "Դասասենյակում ուսուցիչը հարց է ուղղում խմբին"
      }
    }
  },
  {
    "id": "gallery",
    "type": "gallery",
    "enabled": true,
    "content": {
      "title": "Մեր առօրյայից",
      "items": [
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/education/about.webp",
          "alt": "Ուսուցողական զրույց սեղանի շուրջ"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/education/service-1.webp",
          "alt": "Սովորողը գրառում է տետրում"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/education/service-2.webp",
          "alt": "Տետրով անհատական աշխատանք"
        },
        {
          "path": "10000000-0000-4000-8000-000000000002/editorial/education/service-3.webp",
          "alt": "Խումբը միասին ուսումնասիրում է գծապատկերներ"
        }
      ]
    }
  },
  {
    "id": "footer",
    "type": "footer",
    "enabled": true,
    "content": {
      "text": "Ուսումնական կենտրոն · Երևան։ Կայքը ցուցադրական օրինակ է։"
    }
  }
]'),
('education','Բաց Դաս','services','[
  {
    "id": "services",
    "type": "services",
    "enabled": true,
    "content": {
      "eyebrow": "Ծառայություններ",
      "title": "Դասընթացներ և պարապմունքներ",
      "items": [
        {
          "name": "Անգլերեն սկսնակների համար",
          "price": "24,000",
          "duration": "Ամսական՝ 8 դաս",
          "description": "Առօրյա խոսքի և լսելու վարժություններ փոքր խմբում։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/education/service-1.webp",
            "alt": "Սովորողը գրառում է տետրում"
          }
        },
        {
          "name": "Մաթեմատիկայի պարապմունք",
          "price": "6,000",
          "duration": "60 րոպե",
          "description": "Անհատական դաս՝ ընտրված թեմայի և առաջադրանքների շուրջ։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/education/service-2.webp",
            "alt": "Տետրով անհատական աշխատանք"
          }
        },
        {
          "name": "Թվային գրագիտություն",
          "price": "22,000",
          "duration": "Ամսական՝ 6 դաս",
          "description": "Համակարգչային և առցանց գործիքների գործնական կիրառում։",
          "image": {
            "path": "10000000-0000-4000-8000-000000000002/editorial/education/service-3.webp",
            "alt": "Խումբը միասին ուսումնասիրում է գծապատկերներ"
          }
        }
      ]
    }
  },
  {
    "id": "faq",
    "type": "faq",
    "enabled": true,
    "content": {
      "title": "Հաճախ տրվող հարցեր",
      "items": [
        {
          "question": "Կարո՞ղ եմ գրանցվել առանց նախնական գիտելիքի։",
          "answer": "Սկսնակ խմբերի համար նախնական գիտելիք չի պահանջվում։"
        }
      ]
    }
  }
]'),
('education','Բաց Դաս','about','[
  {
    "id": "about",
    "type": "about",
    "enabled": true,
    "content": {
      "eyebrow": "Մեր մասին",
      "title": "Աշխատանք փոքր քայլերով",
      "text": "Դասի սկզբում պարզում ենք՝ ինչ գիտեք և ինչ հարցեր ունեք։ Այնուհետև աշխատում ենք օրինակներով ու գործնական վարժություններով։ Խմբային դասին ևս ժամանակ է հատկացվում անհատական հարցերին։",
      "image": {
        "path": "10000000-0000-4000-8000-000000000002/editorial/education/about.webp",
        "alt": "Ուսուցողական զրույց սեղանի շուրջ"
      },
      "featureTitle": "Ծրագիր ըստ մակարդակի",
      "featureText": "Առաջին զրույցը օգնում է ընտրել համապատասխան խումբ։"
    }
  }
]'),
('education','Բաց Դաս','contact','[
  {
    "id": "booking",
    "type": "booking",
    "enabled": true,
    "content": {
      "eyebrow": "Ամրագրում",
      "title": "Ուղարկեք հայտ",
      "text": "Գրեք, թե ինչ կուզեք սովորել և երբ կարող եք հաճախել։",
      "bandTitle": "Գտեք ձեր հաջորդ դասը",
      "bandText": "Գրեք, թե ինչ կուզեք սովորել և երբ կարող եք հաճախել։",
      "location": "Երևան, Հայաստան"
    }
  },
  {
    "id": "contacts",
    "type": "contacts",
    "enabled": true,
    "content": {
      "title": "Ցուցադրական կոնտակտներ",
      "phone": "+1 202 555 0105",
      "address": "Երևան, Ցուցադրական պողոտա 5 (ցուցադրական)",
      "hours": "Երկ–Ուրբ՝ 10:00–19:00"
    }
  }
]');

update public.sites s set name=d.name
from (select distinct industry,name from editorial_demo_pages) d,public.workspaces w
where w.id=s.workspace_id and w.is_test and s.subdomain='lh-'||d.industry;

insert into public.pages(id,workspace_id,site_id,slug,title,"order",locale,blocks)
select md5(s.id::text||':hy:'||d.slug)::uuid,s.workspace_id,s.id,d.slug,
  case d.slug when '' then 'Գլխավոր' when 'services' then 'Մեր ծառայությունները'
    when 'about' then 'Մեր մասին' when 'contact' then 'Կապ մեզ հետ' end,
  case d.slug when '' then 0 when 'services' then 1 when 'about' then 2 when 'contact' then 3 end,
  'hy',d.blocks
from public.sites s join public.workspaces w on w.id=s.workspace_id
join editorial_demo_pages d on s.subdomain='lh-'||d.industry
where w.is_test
on conflict(site_id,locale,slug) do update set blocks=excluded.blocks,revision=pages.revision+1
where pages.blocks is distinct from excluded.blocks;

with targets as (
  select s.id,s.workspace_id,s.theme,jsonb_agg(
    jsonb_build_object('id',coalesce(p.id,md5(s.id::text||':hy:'||d.slug)::uuid),
      'slug',d.slug,'locale','hy','title',coalesce(p.title,d.name),'seo','{}'::jsonb,
      'order',coalesce(p."order",0),'revision',coalesce(p.revision,0),'blocks',d.blocks)
    order by d.slug) pages
  from public.sites s join public.workspaces w on w.id=s.workspace_id
  join editorial_demo_pages d on s.subdomain='lh-'||d.industry
  left join public.pages p on p.site_id=s.id and p.slug=d.slug and p.locale='hy'
  where w.is_test and s.status='live' group by s.id
)
insert into public.site_versions(workspace_id,site_id,snapshot)
select workspace_id,id,jsonb_build_object('theme',theme,'pages',pages) from targets t
where not exists(select 1 from public.site_versions v where v.site_id=t.id
  and v.id=(select latest.id from public.site_versions latest where latest.site_id=t.id order by created_at desc,id desc limit 1)
  and v.snapshot->'pages'=t.pages);

commit;
