/**
 * Real cats, photographed by real people, shared on Flickr under Creative Commons Attribution 2.0.
 * The band photos had their backgrounds removed; the sleeves are cropped square.
 */
export type Credit = { title: string; by: string; url: string };
export const LICENSE = 'https://creativecommons.org/licenses/by/2.0/';

/** Cut-outs in public/cats, by band member. The ones after king are yours to choose from. */
export const CATS: Record<string, Credit> = {
  patch: { title: "Harry the Cat", by: "Joe Robb", url: "https://www.flickr.com/photos/joerobb/6128208454" },
  spike: { title: "That's Mister Magnus to you!", by: "Jeff B", url: "https://www.flickr.com/photos/jeff83180/2257612694" },
  marlo: { title: "angry felicity", by: "~Pawsitive~Candie_N", url: "https://www.flickr.com/photos/scjn/3587214600" },
  brine: { title: "Get up! I'm hungry #cat #cats #catcontent #catstagram #catsofinstagram #instacat #ilovemycat #blackcat #blackcats #tomcat #blackcatsofinstagram #meow #katze #katzencontent", by: "Sebastian Sälzle", url: "https://www.flickr.com/photos/sebbe_munich/16008377021" },
  wren: { title: "Meow, NYC 11/19/07 - 7 of 8", by: "Rob DiCaterino", url: "https://www.flickr.com/photos/goodrob13/2481215327" },
  baron: { title: "The Grumpiest Cat Alive", by: "Jonathan Keelty", url: "https://www.flickr.com/photos/jonnykeelty/462802956" },
  frost: { title: "Flash to the ceiling gets rid of the \"Red Eye\".", by: "Jerry Kirkhart", url: "https://www.flickr.com/photos/jkirkhart35/11335325886" },
  dot: { title: "Do You Mean Me?", by: "tata_aka_T", url: "https://www.flickr.com/photos/12453467@N00/230031010" },
  grim: { title: "Sad Cat", by: "Nick Ellis", url: "https://www.flickr.com/photos/nickellis74/3800538245" },
  nova: { title: "Ösp - súkkulaði brún, æðisleg augu!", by: "Elma", url: "https://www.flickr.com/photos/24710622@N05/3354715306" },
  midnight: { title: "Frankie the goofball! #cat #funny #cute #love #2014 #summer", by: "Ulyana Gazdick", url: "https://www.flickr.com/photos/50284651@N05/14561747989" },
  disco: { title: "Get the cat!", by: "Michelle Tribe", url: "https://www.flickr.com/photos/greencolander/4299692892" },
  goldie: { title: "crazy jake kitten", by: "Monica R.", url: "https://www.flickr.com/photos/monica_r/8705176351" },
  plunk: { title: "Spindle the Catloaf", by: "Mary-Lynn", url: "https://www.flickr.com/photos/mary-lynn/3024186772" },
  duck: { title: "Cat-TakeThat!Hey=)", by: "jeici1", url: "https://www.flickr.com/photos/jeicy-1/5197029678" },
  boo: { title: "菇嚕嚕：什麼!?中華棒球輸了!?(驚!)", by: "chia ying Yang", url: "https://www.flickr.com/photos/enixii/2764243957" },
  king: { title: "Pretty Fat Cat at Ueno Park", by: "Andrew Chan", url: "https://www.flickr.com/photos/andrewchan/4418314005" },
  mochi: { title: "Fat Cat", by: "Randen Pederson", url: "https://www.flickr.com/photos/chefranden/379812106" },
  tiger: { title: "ADOPTED! Sassy", by: "Rocky Mountain Feline Rescue (formerly known as Animal Rescue and Adpotion Society)", url: "https://www.flickr.com/photos/arascats/405688328" },
  smudge: { title: "Two Legged Cat?", by: "Supernan", url: "https://www.flickr.com/photos/supernan/788867186" },
  pepper: { title: "Meowski the cat", by: "flikr", url: "https://www.flickr.com/photos/flikr/8962383484" },
  ohai: { title: "o hai. whats going on in this thread guys?", by: "rmfd", url: "https://www.flickr.com/photos/cyan2004/3302235667" },
  box: { title: "Firsalar the fluffy cat loves to sit in boxes", by: "Helena Jacoba", url: "https://www.flickr.com/photos/69302634@N02/9651665312" },
  lol: { title: "Laughing kitty", by: "k4dordy", url: "https://www.flickr.com/photos/8593364@N06/3486527133" },
  smug: { title: "Fat Cat", by: "Alden Chadwick", url: "https://www.flickr.com/photos/aldenchadwick/18891846160" },
  yawn: { title: "Cat yawn", by: "Sergio Vassio Photography", url: "https://www.flickr.com/photos/expose_switch/6776976583" },
};

/** Square photos in public/sleeves, for songs without a cover. */
export const SLEEVES: Credit[] = [
  { title: "Cat in the Box", by: "admiller", url: "https://www.flickr.com/photos/ampm/3481540472" },
  { title: "Fat White Cat", by: "brokinhrt2", url: "https://www.flickr.com/photos/dq090702/2800803306" },
  { title: "Mon chat en plein agility!", by: "Nicolas Torres - Puy Virginie", url: "https://www.flickr.com/photos/torres-puy/8395464742" },
  { title: "The Cat in the Hat", by: "Robin Zebrowski", url: "https://www.flickr.com/photos/firepile/453021297" },
  { title: "Cat in Pumpkin Hat", by: "Petful", url: "https://www.flickr.com/photos/petsadviser-pix/8126559828" },
  { title: "cat hat", by: "Sandy Schultz", url: "https://www.flickr.com/photos/chatblanc1/5211883010" },
  { title: "Mamma in a Box!", by: "Adriano Makoto Suzuki", url: "https://www.flickr.com/photos/makoto-suzuki/8732019243" },
  { title: "Miauuu!", by: "Ma1974", url: "https://www.flickr.com/photos/ma1974/386548815" },
  { title: "sweet pea the kitten: \"I'm so cute!\"", by: "Monica R.", url: "https://www.flickr.com/photos/monica_r/8706297976" },
  { title: "Happy Caturday !", by: "Trish Hamme", url: "https://www.flickr.com/photos/trishhamme/15981111284" },
  { title: "Fat Cat", by: "brokinhrt2", url: "https://www.flickr.com/photos/dq090702/2837577272" },
  { title: "Cat Tongue", by: "David~O", url: "https://www.flickr.com/photos/8106459@N07/2097169416" },
];
