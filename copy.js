const messages = {
  hello: ['Hi', 'नमस्ते', 'Namaste', 'வணக்கம்'],
  formal: ['Greetings', 'नमस्कार', 'Namaskar', 'வணக்கம்'],
  CUSTOMER_NOT_REACHABLE: [
    'We couldn’t reach you.',
    'आपसे संपर्क नहीं हो पाया।',
    'Aapse contact nahi hua.',
    'உங்களைத் தொடர்பு கொள்ள முடியவில்லை.',
  ],
  FUTURE_DELIVERY_REQUESTED: [
    'You requested a later delivery.',
    'आपने बाद में डिलीवरी मांगी थी।',
    'Aapne baad mein delivery maangi thi.',
    'பிறகு அனுப்பச் சொன்னீர்கள்.',
  ],
  CUSTOMER_REFUSED: [
    'Delivery was declined. Would you like another attempt or a return?',
    'डिलीवरी मना हुई थी। फिर भेजें या वापस करें?',
    'Delivery refuse hui thi. Dobara bhejein ya return karein?',
    'டெலிவரி மறுக்கப்பட்டது. மீண்டும் அனுப்பவா அல்லது திருப்பி அனுப்பவா?',
  ],
  COD_NOT_READY: [
    'Cash wasn’t ready. Switch to online payment or choose another slot?',
    'नकद तैयार नहीं था। ऑनलाइन भुगतान करेंगे या नया समय चुनेंगे?',
    'Cash ready nahi tha. Online pay karenge ya naya slot chahiye?',
    'பணம் தயாராக இல்லை. ஆன்லைனில் செலுத்தவா அல்லது வேறு நேரம் வேண்டுமா?',
  ],
  ADDRESS_ISSUE: [
    'Please send your house number, street, nearby landmark and six-digit pincode.',
    'मकान नंबर, गली, पास की निशानी और छह अंकों का पिनकोड भेजें।',
    'House number, street, landmark aur 6 digit pincode bhejein.',
    'வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம் மற்றும் ஆறு இலக்க பின்கோடு அனுப்பவும்.',
  ],
  slot: [
    'Which day and time works? Morning, afternoon or evening?',
    'किस दिन और कब भेजें? सुबह, दोपहर या शाम?',
    'Kis din aur kab bhejein? Subah, dopahar ya shaam?',
    'எந்த நாள், எந்த நேரம்? காலை, மதியம் அல்லது மாலை?',
  ],
  invalid: [
    'Choose today or the next three days, excluding Sunday.',
    'आज या अगले तीन दिन में से चुनें, रविवार छोड़कर।',
    'Aaj se agle 3 din tak, Sunday chhod kar chunein.',
    'இன்று முதல் அடுத்த மூன்று நாட்களுக்குள் ஞாயிறு தவிர தேர்வு செய்யவும்.',
  ],
  pin: [
    'That pincode is invalid or outside our delivery area. Send another six-digit pincode.',
    'यहाँ डिलीवरी संभव नहीं या पिन गलत है। दूसरा छह अंकों का पिन भेजें।',
    'Pin galat hai ya service nahi hai. Doosra 6 digit pin bhejein.',
    'தவறான பின்கோடு அல்லது சேவை இல்லை. வேறு ஆறு இலக்க பின்கோடு அனுப்பவும்.',
  ],
  confirm: [
    'Please confirm. Yes or no?',
    'पुष्टि करें। हाँ या नहीं?',
    'Confirm karein. Haan ya nahi?',
    'உறுதிப்படுத்தவும். ஆம் அல்லது இல்லை?',
  ],
  reattempt: [
    'Deliver again',
    'दोबारा डिलीवरी',
    'Dobara delivery',
    'மீண்டும் டெலிவரி',
  ],
  morning: ['morning', 'सुबह', 'subah', 'காலை'],
  afternoon: ['afternoon', 'दोपहर', 'dopahar', 'மதியம்'],
  evening: ['evening', 'शाम', 'shaam', 'மாலை'],
  address: [
    'Change address',
    'पता बदलें',
    'Pata badlein',
    'முகவரியை மாற்றவும்',
  ],
  'payment-mode': [
    'Switch to prepaid? The payment link comes from Dellivery.',
    'ऑनलाइन भुगतान चुनें? लिंक Dellivery भेजेगा।',
    'Prepaid karein? Link Dellivery bhejega.',
    'ஆன்லைனில் செலுத்தவா? Dellivery இணைப்பை அனுப்பும்.',
  ],
  rto: [
    'Return this order to the seller?',
    'ऑर्डर विक्रेता को वापस भेजें?',
    'Order seller ko wapas bhejein?',
    'ஆர்டரை விற்பனையாளரிடம் திருப்பி அனுப்பவா?',
  ],
  done: [
    'Confirmed. Thank you.',
    'पुष्टि हो गई। धन्यवाद।',
    'Confirm ho gaya. Dhanyavaad.',
    'உறுதி செய்யப்பட்டது. நன்றி.',
  ],
  stop: [
    'Messages stopped.',
    'संदेश बंद कर दिए हैं।',
    'Messages band kar diye.',
    'செய்திகள் நிறுத்தப்பட்டன.',
  ],
  close: [
    'Sorry for the trouble. We’ll end here. Dellivery support can help.',
    'असुविधा के लिए खेद है। बातचीत यहीं समाप्त करते हैं। Dellivery सहायता से संपर्क करें।',
    'Sorry, yahin chat band karte hain. Dellivery support se sampark karein.',
    'சிரமத்திற்கு மன்னிக்கவும். இத்துடன் முடிக்கிறோம். Dellivery உதவியை அணுகவும்.',
  ],
  money: [
    'I can’t offer refunds, discounts or free delivery. Another attempt or a return?',
    'रिफंड या छूट का वादा नहीं कर सकते। फिर भेजें या वापस करें?',
    'Refund ya discount offer nahi kar sakte. Dobara bhejein ya return?',
    'பணம் திரும்பவோ தள்ளுபடியோ தர இயலாது. மீண்டும் அனுப்பவா அல்லது திருப்பவா?',
  ],
  redirect: [
    'I can help with delivery, address changes, payment or returns. What would you like?',
    'डिलीवरी, पता, भुगतान या वापसी में क्या मदद चाहिए?',
    'Delivery, pata, payment ya return mein kya help chahiye?',
    'டெலிவரி, முகவரி, கட்டணம் அல்லது திருப்பி அனுப்புவதில் என்ன உதவி வேண்டும்?',
  ],
  human: [
    'I’ve asked the delivery desk to review this.',
    'हमारी टीम इसकी जाँच करेगी।',
    'Team isse check karegi.',
    'எங்கள் குழு சரிபார்க்கும்.',
  ],
  remind: [
    'Do you still need help with this delivery?',
    'क्या अभी भी डिलीवरी में मदद चाहिए?',
    'Delivery mein abhi bhi help chahiye?',
    'டெலிவரிக்கு இன்னும் உதவி வேண்டுமா?',
  ],
}
export function say(c, key) {
  return (
    messages[key][['en', 'hi', 'hinglish', 'ta'].indexOf(c.lang)] ||
    messages[key][0]
  )
}
