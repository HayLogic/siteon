export const extraLanguages=["ru","en"];
export const languageLabels={hy:"Հայերեն",ru:"Русский",en:"English"};
export const switchLabels={hy:"ՀԱՅ",ru:"РУС",en:"ENG"};
export const languageStatus={draft:"Թարգմանված չէ",ready:"Պատրաստ",disabled:"Անջատված"};

const rows={
  home:["Գլխավոր","Главная","Home"],services:["Մեր ծառայությունները","Услуги","Services"],shop:["Խանութ","Магазин","Shop"],
  about:["Մեր մասին","О нас","About"],contact:["Կապ մեզ հետ","Контакты","Contact"],privacy:["Գաղտնիության ծանուցում","Конфиденциальность","Privacy notice"],
  menu:["Ընտրացանկ","Меню","Menu"],language:["Լեզուներ","Языки","Languages"],pages:["Էջեր","Страницы","Pages"],
  hours:["Աշխատանքային ժամեր","Часы работы","Opening hours"],book:["Ամրագրել","Записаться","Book now"],
  more:["Մանրամասներ","Подробнее","Learn more"],readMore:["Իմանալ ավելին","Подробнее","Read more"],
  allServices:["Բոլոր ծառայությունները","Все услуги","All services"],faq:["Հարցեր և պատասխաններ","Вопросы и ответы","Questions and answers"],
  gallery:["Լուսանկարներ","Фотографии","Gallery"],reviews:["Կարծիքներ","Отзывы","Reviews"],booking:["Ամրագրում","Запись","Booking"],
  bookingBand:["Ամրագրեք կամ կապվեք մեզ հետ","Запишитесь или свяжитесь с нами","Book or get in touch"],
  map:["Ինչպես գտնել մեզ","Как нас найти","Find us"],mapTitle:["Քարտեզ","Карта","Map"],
  openMap:["Բացել Google Maps-ում","Открыть в Google Maps","Open in Google Maps"],
  directions:["Ճանապարհը","Проложить маршрут","Directions"],call:["Զանգահարել","Позвонить","Call"],
  write:["Գրել","Написать в","Message on"],social:["էջ","страница","page"],
  phone:["Հեռախոս","Телефон","Phone"],name:["Անուն","Имя","Name"],message:["Հաղորդագրություն","Сообщение","Message"],
  consent:["Համաձայն եմ, որ այս հայտի վերաբերյալ կապվեք ինձ հետ։","Я согласен, чтобы со мной связались по этой заявке.","I agree to be contacted about this request."],
  send:["Ուղարկել հայտը","Отправить заявку","Send request"],sent:["Հայտն ուղարկված է։","Заявка отправлена.","Request sent."],
  invalid:["Ստուգեք ձևի տվյալները։","Проверьте данные формы.","Check your form details."],
  verify:["Հաստատեք անվտանգության ստուգումը և կրկին փորձեք։","Пройдите проверку и попробуйте ещё раз.","Complete the security check and try again."],
  limited:["Չափազանց շատ հայտեր։ Փորձեք ավելի ուշ։","Слишком много запросов. Попробуйте позже.","Too many requests. Try again later."],
  unavailable:["Առցանց հայտերն այս պահին հասանելի չեն։","Онлайн-заявки временно недоступны.","Online requests are temporarily unavailable."],
  failed:["Հայտն ուղարկել չհաջողվեց։ Կրկին փորձեք։","Не удалось отправить заявку. Попробуйте ещё раз.","Could not send the request. Try again."],
  required:["Պարտադիր դաշտ","Обязательное поле","Required field"],optional:["ըստ ցանկության","необязательно","optional"],
  select:["Ընտրեք տարբերակ։","Выберите вариант.","Choose an option."],
  cart:["Զամբյուղ","Корзина","Cart"],add:["Ավելացնել զամբյուղ","В корзину","Add to cart"],added:["Ավելացվեց զամբյուղ","Добавлено в корзину","Added to cart"],
  viewCart:["Դիտել զամբյուղը","Открыть корзину","View cart"],size:["Չափս","Размер","Size"],color:["Գույն","Цвет","Colour"],
  chooseSize:["Ընտրեք չափսը։","Выберите размер.","Choose a size."],chooseColor:["Ընտրեք գույնը։","Выберите цвет.","Choose a colour."],
  qty:["Քանակ","Количество","Quantity"],minus:["Նվազեցնել քանակը","Уменьшить количество","Decrease quantity"],plus:["Ավելացնել քանակը","Увеличить количество","Increase quantity"],
  all:["Բոլորը","Все","All"],catalog:["Դիտել ապրանքները","Смотреть товары","Browse products"],featured:["Ընտրված ապրանքներ","Избранные товары","Featured products"],
  related:["Նմանատիպ ապրանքներ","Похожие товары","Related products"],description:["Նկարագրություն","Описание","Description"],
  search:["Որոնել ապրանք","Поиск товаров","Search products"],noResults:["Որոնմամբ ապրանք չի գտնվել։","Товары не найдены.","No products match your search."],
  emptyShop:["Ապրանքներ դեռ չկան։","Товаров пока нет.","No products yet."],emptyCart:["Զամբյուղը դատարկ է։","Корзина пуста.","Your cart is empty."],
  available:["Առկա է","В наличии","In stock"],preorder:["Պատվերով","Под заказ","Available to order"],soldout:["Վերջացել է","Нет в наличии","Out of stock"],
  remove:["Հեռացնել","Удалить","Remove"],total:["Ընդամենը","Итого","Total"],deliveryMethod:["Ստացման եղանակ","Способ получения","Fulfilment method"],
  delivery:["Առաքում","Доставка","Delivery"],pickup:["Ինքնուրույն վերցնում","Самовывоз","Pickup"],address:["Առաքման հասցե","Адрес доставки","Delivery address"],
  comment:["Մեկնաբանություն","Комментарий","Comment"],orderConsent:["Համաձայն եմ, որ իմ տվյալներն օգտագործվեն այս պատվերի համար։","Я согласен на обработку данных для этого заказа.","I agree to the use of my details for this order."],
  order:["Ուղարկել պատվերը","Отправить заказ","Send order"],orderAccepted:["Պատվերն ընդունված է","Заказ принят","Order received"],
  orderCallback:["Մենք կզանգահարենք պատվերը հաստատելու համար","Мы позвоним для подтверждения заказа","We’ll call to confirm your order"],
  noConfirmation:["Այս դիտարկիչում պատվերի հաստատում չկա։","В этом браузере подтверждения заказа нет.","No order confirmation in this browser."],
  backShop:["Վերադառնալ խանութ","Вернуться в магазин","Back to the shop"],
  source:["Աղբյուր","Источник","Source"],
  fulfilment:["Առաքում և վերցնում","Доставка и самовывоз","Delivery and pickup"],
  orderNumber:["Պատվերի համարը","Номер заказа","Order number"],cartLimit:["Զամբյուղի սահմանաչափը լրացել է։","Достигнут лимит корзины.","Your cart is full."],
  cartFailed:["Չհաջողվեց պահպանել զամբյուղը։","Не удалось сохранить корзину.","Could not save the cart."],
  orderFailed:["Չհաջողվեց ուղարկել պատվերը։ Կրկին փորձեք։","Не удалось оформить заказ. Попробуйте ещё раз.","Could not place your order. Try again."],
  cookies:["Թխուկների կարգավորումներ","Настройки файлов cookie","Cookie settings"],
  cookieText:["Կարող ենք օգտագործել վերլուծական թխուկներ՝ կայքը բարելավելու համար։","Аналитические файлы cookie помогают улучшить сайт.","Analytics cookies help us improve the site."],
  accept:["Ընդունել","Принять","Accept"],decline:["Մերժել","Отклонить","Decline"],
  powered:["Պատրաստված է siteon.am-ում","Сделано на siteon.am","Made with siteon.am"],
  quick:["Կարճ պատասխան","Краткий ответ","Quick answer"],item:["Լուսանկար","Фото","Photo"],close:["Փակել","Закрыть","Close"],
};

export function localeOf(value) { return extraLanguages.includes(value)?value:"hy"; }
export function tenantUi(locale) {
  const index={hy:0,ru:1,en:2}[localeOf(locale)];
  return Object.fromEntries(Object.entries(rows).map(([key,values])=>[key,values[index]]));
}

export function localizedCatalog(catalog,translation) {
  if (!catalog || !translation) return catalog;
  return {...catalog,
    products:catalog.products.map(product=>{
      const translated=translation.products?.[product.slug];
      if (!translated) return product;
      return {...product,...Object.fromEntries(["name","short","description"].flatMap(key=>
        typeof translated[key]==="string" && translated[key].trim()?[[key,translated[key]]]:[])),
        translatedSizes:Array.isArray(translated.sizes)?translated.sizes.map(value=>typeof value==="string"?value:""):[],
        translatedColors:Array.isArray(translated.colors)?translated.colors.map(value=>typeof value==="string"?value:""):[],
      };
    }),
    categories:catalog.categories.map(category=>({...category,name:
      typeof translation.categories?.[category.slug]?.name==="string" && translation.categories[category.slug].name.trim()?
        translation.categories[category.slug].name:category.name})),
  };
}
