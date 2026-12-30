/**
 * Real cats, photographed by real people, shared on Flickr under Creative Commons Attribution 2.0.
 * The band photos had their backgrounds removed; the sleeves are cropped square.
 */
export type Credit = { title: string; by: string; url: string };
export const LICENSE = 'https://creativecommons.org/licenses/by/2.0/';

/** Cut-outs in public/cats, by band member. The last four are yours to choose from. */
export const CATS: Record<string, Credit> = {
  patch: { title: "Harry the Cat", by: "Joe Robb", url: "https://www.flickr.com/photos/joerobb/6128208454" },
  spike: { title: "62605", by: "弱智鮪魚", url: "https://www.flickr.com/photos/23268730@N06/2245749005" },
  marlo: { title: "proud kitty", by: "Thomas's Pics", url: "https://www.flickr.com/photos/60900612@N08/14511163710" },
  brine: { title: "Golden kitten", by: "José Moutinho", url: "https://www.flickr.com/photos/jamoutinho/5917807945" },
  wren: { title: "young kitten", by: "Angelin Song", url: "https://www.flickr.com/photos/96308648@N05/8885888537" },
  baron: { title: "chucky", by: "Bruce Fingerhood", url: "https://www.flickr.com/photos/springfieldhomer/3524409074" },
  frost: { title: "more food? soon?", by: "vvverve", url: "https://www.flickr.com/photos/77925356@N07/11111527036" },
  dot: { title: "Shana :: 2 of 2", by: "Lachlan Donald", url: "https://www.flickr.com/photos/lox/348575751" },
  grim: { title: "Sad Cat", by: "Nick Ellis", url: "https://www.flickr.com/photos/nickellis74/3800538245" },
  nova: { title: "Ugly Aja", by: "Paul Lewis", url: "https://www.flickr.com/photos/pjlewis/46136033" },
  midnight: { title: "schwarze Katze", by: "Josef Wenzel", url: "https://www.flickr.com/photos/98108560@N08/15682034899" },
  disco: { title: "나는 이 결혼 반댈세", by: "Kay Kim", url: "https://www.flickr.com/photos/kaykim/3952093157" },
  goldie: { title: "2014-11-02 Random DSC 9727", by: "Eselsmann™", url: "https://www.flickr.com/photos/eselsmann/15807417752" },
  plunk: { title: "Copperfield", by: "Eli Christman", url: "https://www.flickr.com/photos/gammaman/6367529499" },
  duck: { title: "Floqui", by: "Vicent Ibanez", url: "https://www.flickr.com/photos/banzy/12460888" },
  boo: { title: "dscn0385", by: "Alan Light", url: "https://www.flickr.com/photos/alan-light/221516310/in/album-72157594232289128/" },
  king: { title: "Who? Me?", by: "Lisa", url: "https://www.flickr.com/photos/49404126@N00/97911258" },
  mochi: { title: "That look!", by: "M_AlPhotography", url: "https://www.flickr.com/photos/manaralrawahi/8639914552" },
  tiger: { title: "_DSC5114", by: "Petra Bensted", url: "https://www.flickr.com/photos/chillmimi/22079666836" },
  smudge: { title: "猫、魎皇鬼", by: "muo1417", url: "https://www.flickr.com/photos/121004196@N06/14975531355" },
  pepper: { title: "So curious. #cat #loft #tinyhouse", by: "Tammy Strobel", url: "https://www.flickr.com/photos/rowdykittens/8334821368" },
};

/** Square photos in public/sleeves, for songs without a cover. */
export const SLEEVES: Credit[] = [
  { title: "Rufus-coricato", by: "Ezio Longo", url: "https://www.flickr.com/photos/lufial/6280170773" },
  { title: "Oreo", by: "Adrian Wallace", url: "https://www.flickr.com/photos/clovenhoof/3124620202" },
  { title: "meow", by: "Heidi De Vries", url: "https://www.flickr.com/photos/veritatem/33825850" },
  { title: "d6Hmomoy", by: "hmomoy", url: "https://www.flickr.com/photos/53807034@N05/5467599251" },
  { title: "Cat: η γάτα", by: "Duncan Hull", url: "https://www.flickr.com/photos/dullhunk/1601458023" },
  { title: "0206 zen cat", by: "David Morris", url: "https://www.flickr.com/photos/revdave/382112341" },
  { title: "dimension felina", by: "Frank Hemme", url: "https://www.flickr.com/photos/franciscodelossantos/3442195145" },
  { title: "DSC00405", by: "SaraLowgren", url: "https://www.flickr.com/photos/saralowgren/5296060933" },
  { title: "Cat on his back!", by: "Marshall Kirkpatrick", url: "https://www.flickr.com/photos/16765047@N00/5428053175" },
  { title: "NL* Titran's Kill Eagle", by: "Pieter & Renée Lanser", url: "https://www.flickr.com/photos/titrans/14435420852" },
  { title: "\"Sookie!\"", by: "dann toliver", url: "https://www.flickr.com/photos/00dann/5301953173" },
  { title: "Hình0083", by: "đỗ hồng ngọc", url: "https://www.flickr.com/photos/rubyxu810/6892188624" },
];
