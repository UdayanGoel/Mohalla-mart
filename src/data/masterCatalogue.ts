import type { MARKET_CATEGORIES } from '../types/marketplace';

export interface MasterCatalogueSeedItem {
  id: string;
  slug: string;
  name: string;
  category: (typeof MARKET_CATEGORIES)[number];
  subcategory: string;
  brand: string;
  unit: string;
  description: string;
  imageUrl: string;
  keywords: string[];
}

export const MASTER_CATALOGUE_SEED: MasterCatalogueSeedItem[] = [
  {
    "id": "cat_red_onions",
    "slug": "fresh-farm-fresh-red-onions-1-kg",
    "name": "Fresh Red Onions",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "1 kg",
    "description": "Crisp Nashik red onions ideal for daily curries, tadka, and salads.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Red_Onion_on_White.JPG/960px-Red_Onion_on_White.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "onion",
      "onions",
      "pyaz",
      "red onion"
    ]
  },
  {
    "id": "cat_potatoes",
    "slug": "fresh-farm-fresh-potatoes-aloo-1-kg",
    "name": "Fresh Potatoes (Aloo)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "1 kg",
    "description": "Farm-fresh washed potatoes suitable for boiling, frying, and curries.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/a/a3/234_Solanum_tuberosum_L.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "potato",
      "potatoes",
      "aloo"
    ]
  },
  {
    "id": "cat_tomatoes",
    "slug": "fresh-farm-fresh-red-tomatoes-500-g",
    "name": "Fresh Red Tomatoes",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "500 g",
    "description": "Juicy vine-ripened red tomatoes for everyday cooking and chutneys.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/d/d2/Tomatoes_plain_and_sliced.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "tomato",
      "tomatoes",
      "tamatar"
    ]
  },
  {
    "id": "cat_okra_bhindi",
    "slug": "fresh-farm-fresh-lady-finger-bhindi-500-g",
    "name": "Fresh Lady Finger (Bhindi)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "500 g",
    "description": "Tender green okra pods picked fresh for stir-fry and stuffed bhindi.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/b/bf/Abelmoschus_esculentus.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "bhindi",
      "okra",
      "lady finger",
      "vegetables"
    ]
  },
  {
    "id": "cat_cauliflower",
    "slug": "fresh-farm-fresh-cauliflower-gobhi-1-pc",
    "name": "Fresh Cauliflower (Gobhi)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "1 pc",
    "description": "Firm white cauliflower florets with crisp outer leaves.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Starr_080103-1275_Brassica_oleracea_var._botrytis.jpg/960px-Starr_080103-1275_Brassica_oleracea_var._botrytis.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "cauliflower",
      "gobhi",
      "phool gobhi"
    ]
  },
  {
    "id": "cat_bottle_gourd",
    "slug": "fresh-farm-fresh-bottle-gourd-lauki-1-pc",
    "name": "Fresh Bottle Gourd (Lauki)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "1 pc",
    "description": "Tender green bottle gourd rich in water and fibre.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/c/cd/Lagenaria_siceraria_Clavata_Group1SHSU.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "lauki",
      "bottle gourd",
      "dudhi",
      "ghiya"
    ]
  },
  {
    "id": "cat_green_peas",
    "slug": "fresh-farm-fresh-green-peas-matar-500-g",
    "name": "Fresh Green Peas (Matar)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "500 g",
    "description": "Sweet tender green peas in pods for matar paneer and pulao.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Doperwt_rijserwt_peulen_Pisum_sativum.jpg/960px-Doperwt_rijserwt_peulen_Pisum_sativum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "peas",
      "matar",
      "green peas"
    ]
  },
  {
    "id": "cat_carrots",
    "slug": "fresh-farm-fresh-red-carrots-gajar-500-g",
    "name": "Fresh Red Carrots (Gajar)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "500 g",
    "description": "Crisp sweet carrots ideal for sabzi, salads, and halwa.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Carrots_of_many_colors.jpg/960px-Carrots_of_many_colors.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "carrot",
      "carrots",
      "gajar"
    ]
  },
  {
    "id": "cat_capsicum",
    "slug": "fresh-farm-fresh-bell-pepper-capsicum-500-g",
    "name": "Fresh Bell Pepper (Capsicum)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "500 g",
    "description": "Crunchy green bell peppers great for stir-fries and paneer dishes.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Red_capsicum_and_cross_section.jpg/960px-Red_capsicum_and_cross_section.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "capsicum",
      "bell pepper",
      "shimla mirch"
    ]
  },
  {
    "id": "cat_ginger",
    "slug": "fresh-farm-fresh-ginger-adrak-250-g",
    "name": "Fresh Ginger (Adrak)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "250 g",
    "description": "Aromatic fresh ginger rhizomes for masala chai and curries.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/7/77/Ginger_on_cutting_board.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "ginger",
      "adrak"
    ]
  },
  {
    "id": "cat_garlic",
    "slug": "fresh-farm-fresh-garlic-lahsun-250-g",
    "name": "Fresh Garlic (Lahsun)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "250 g",
    "description": "Pungent farm-fresh garlic bulbs essential for Indian cooking.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Garlic.JPG/960px-Garlic.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "garlic",
      "lahsun",
      "lehsun"
    ]
  },
  {
    "id": "cat_green_chilli",
    "slug": "fresh-farm-fresh-green-chillies-200-g",
    "name": "Fresh Green Chillies",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Vegetables",
    "brand": "Fresh Farm",
    "unit": "200 g",
    "description": "Spicy fresh green chillies for tempering and chutneys.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/c/ce/Chili_green.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "chilli",
      "chillies",
      "mirch",
      "hari mirch"
    ]
  },
  {
    "id": "cat_spinach",
    "slug": "fresh-farm-fresh-spinach-palak-250-g",
    "name": "Fresh Spinach (Palak)",
    "category": "Fruits & Vegetables",
    "subcategory": "Leafy Greens & Herbs",
    "brand": "Fresh Farm",
    "unit": "250 g",
    "description": "Tender dark green spinach leaves cleaned and bunched fresh.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Spinach_leaves.jpg/960px-Spinach_leaves.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "spinach",
      "palak",
      "leafy greens"
    ]
  },
  {
    "id": "cat_coriander",
    "slug": "fresh-farm-fresh-coriander-dhania-100-g",
    "name": "Fresh Coriander (Dhania)",
    "category": "Fruits & Vegetables",
    "subcategory": "Leafy Greens & Herbs",
    "brand": "Fresh Farm",
    "unit": "100 g",
    "description": "Fragrant green coriander leaves for garnishing and chutneys.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/A_scene_of_Coriander_leaves.JPG/960px-A_scene_of_Coriander_leaves.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "coriander",
      "dhania",
      "cilantro"
    ]
  },
  {
    "id": "cat_mint",
    "slug": "fresh-farm-fresh-mint-leaves-pudina-100-g",
    "name": "Fresh Mint Leaves (Pudina)",
    "category": "Fruits & Vegetables",
    "subcategory": "Leafy Greens & Herbs",
    "brand": "Fresh Farm",
    "unit": "100 g",
    "description": "Cooling fresh mint leaves for chutneys, raita, and summer drinks.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Mentha_arvensis_-_p%C3%B5ldm%C3%BCnt_Keila.jpg/960px-Mentha_arvensis_-_p%C3%B5ldm%C3%BCnt_Keila.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "mint",
      "pudina",
      "herbs"
    ]
  },
  {
    "id": "cat_bananas",
    "slug": "fresh-farm-fresh-robusta-bananas-6-pcs",
    "name": "Fresh Robusta Bananas",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Fruits",
    "brand": "Fresh Farm",
    "unit": "6 pcs",
    "description": "Naturally sweet yellow bananas packed with potassium and energy.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Hand_of_bananas_with_yellow_accent.jpg/960px-Hand_of_bananas_with_yellow_accent.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "banana",
      "bananas",
      "kela",
      "fruit"
    ]
  },
  {
    "id": "cat_red_apples",
    "slug": "fresh-farm-fresh-red-apples-1-kg",
    "name": "Fresh Red Apples",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Fruits",
    "brand": "Fresh Farm",
    "unit": "1 kg",
    "description": "Crisp, juicy Kashmiri-style red apples great for snacking.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Red_Apple.jpg/960px-Red_Apple.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "apple",
      "apples",
      "seb",
      "red apple"
    ]
  },
  {
    "id": "cat_pomegranate",
    "slug": "fresh-farm-fresh-pomegranate-anar-500-g",
    "name": "Fresh Pomegranate (Anar)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Fruits",
    "brand": "Fresh Farm",
    "unit": "500 g",
    "description": "Ruby-red sweet pomegranate arils rich in antioxidants.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Pomegranate02_edit.jpg/960px-Pomegranate02_edit.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "pomegranate",
      "anar",
      "fruit"
    ]
  },
  {
    "id": "cat_lemons",
    "slug": "fresh-farm-fresh-lemons-nimbu-250-g",
    "name": "Fresh Lemons (Nimbu)",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Fruits",
    "brand": "Fresh Farm",
    "unit": "250 g",
    "description": "Zesty juicy yellow lemons for nimbu pani, salads, and marinades.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Lemon.jpg/960px-Lemon.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "lemon",
      "lemons",
      "nimbu",
      "lime"
    ]
  },
  {
    "id": "cat_oranges",
    "slug": "fresh-farm-fresh-sweet-oranges-1-kg",
    "name": "Fresh Sweet Oranges",
    "category": "Fruits & Vegetables",
    "subcategory": "Fresh Fruits",
    "brand": "Fresh Farm",
    "unit": "1 kg",
    "description": "Juicy citrus oranges ideal for fresh juice and snacking.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Citrus_fruits.jpg/960px-Citrus_fruits.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "orange",
      "oranges",
      "santara",
      "fruit"
    ]
  },
  {
    "id": "cat_amul_gold_milk",
    "slug": "amul-amul-gold-full-cream-milk-1-l",
    "name": "Amul Gold Full Cream Milk",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Milk & Curd",
    "brand": "Amul",
    "unit": "1 L",
    "description": "Rich full cream UHT milk ideal for tea, coffee, kheer, and dahi.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/226/0107/front_en.3.400.jpg",
    "keywords": [
      "milk",
      "doodh",
      "amul gold",
      "full cream"
    ]
  },
  {
    "id": "cat_amul_masti_dahi",
    "slug": "amul-amul-masti-dahi-curd-400-g",
    "name": "Amul Masti Dahi Curd",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Milk & Curd",
    "brand": "Amul",
    "unit": "400 g",
    "description": "Thick, creamy, and naturally fermented pasteurised curd.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/220/2220/front_en.7.400.jpg",
    "keywords": [
      "curd",
      "dahi",
      "yogurt",
      "amul",
      "masti"
    ]
  },
  {
    "id": "cat_amul_paneer",
    "slug": "amul-amul-fresh-malai-paneer-200-g",
    "name": "Amul Fresh Malai Paneer",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Paneer & Cheese",
    "brand": "Amul",
    "unit": "200 g",
    "description": "Soft and creamy block paneer vacuum-packed for freshness.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/218/0115/front_en.6.400.jpg",
    "keywords": [
      "paneer",
      "cottage cheese",
      "amul",
      "malai paneer"
    ]
  },
  {
    "id": "cat_white_bread",
    "slug": "harvest-gold-fresh-white-sandwich-bread-400-g",
    "name": "Fresh White Sandwich Bread",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Bread & Eggs",
    "brand": "Harvest Gold",
    "unit": "400 g",
    "description": "Soft sliced white bread loaf ideal for daily toast and sandwiches.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/f/f3/White_bread_800.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "bread",
      "white bread",
      "sandwich bread",
      "loaf"
    ]
  },
  {
    "id": "cat_white_eggs",
    "slug": "farm-fresh-farm-fresh-white-eggs-6-pcs",
    "name": "Farm Fresh White Eggs",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Bread & Eggs",
    "brand": "Farm Fresh",
    "unit": "6 pcs",
    "description": "Clean protein-rich white shell farm eggs.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Brown_and_white_eggs.jpg/960px-Brown_and_white_eggs.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "egg",
      "eggs",
      "anda",
      "white eggs"
    ]
  },
  {
    "id": "cat_brown_eggs",
    "slug": "farm-fresh-country-brown-eggs-6-pcs",
    "name": "Country Brown Eggs",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Bread & Eggs",
    "brand": "Farm Fresh",
    "unit": "6 pcs",
    "description": "Nutritious free-range style brown shell eggs.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/8/81/Brown_chicken_egg.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "egg",
      "eggs",
      "brown eggs",
      "anda"
    ]
  },
  {
    "id": "cat_sooji",
    "slug": "fresh-mill-roasted-bombay-rava-sooji-500-g",
    "name": "Roasted Bombay Rava / Sooji",
    "category": "Atta, Rice & Dal",
    "subcategory": "Atta & Flours",
    "brand": "Fresh Mill",
    "unit": "500 g",
    "description": "Coarse wheat semolina ideal for upma, idli, and suji halwa.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Sa_semolina_far.jpg/960px-Sa_semolina_far.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "sooji",
      "suji",
      "rava",
      "semolina"
    ]
  },
  {
    "id": "cat_sona_masoori",
    "slug": "pure-grain-aged-sona-masoori-white-rice-5-kg",
    "name": "Aged Sona Masoori White Rice",
    "category": "Atta, Rice & Dal",
    "subcategory": "Rice & Poha",
    "brand": "Pure Grain",
    "unit": "5 kg",
    "description": "Lightweight everyday white rice ideal for steamed rice, pongal, and idli.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/WhiteRice.jpg/960px-WhiteRice.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "rice",
      "sona masoori",
      "white rice",
      "chawal"
    ]
  },
  {
    "id": "cat_poha",
    "slug": "pure-grain-thick-flattened-rice-poha-500-g",
    "name": "Thick Flattened Rice (Poha)",
    "category": "Atta, Rice & Dal",
    "subcategory": "Rice & Poha",
    "brand": "Pure Grain",
    "unit": "500 g",
    "description": "Flattened rice flakes ideal for quick healthy kanda batata poha.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Poha%2C_a_snack_made_of_flattened_rice.jpg/960px-Poha%2C_a_snack_made_of_flattened_rice.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "poha",
      "flattened rice",
      "tata sampann",
      "chivda"
    ]
  },
  {
    "id": "cat_fortune_sunflower",
    "slug": "fortune-fortune-sunlite-refined-sunflower-oil-1-l",
    "name": "Fortune Sunlite Refined Sunflower Oil",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Cooking Oils & Ghee",
    "brand": "Fortune",
    "unit": "1 L",
    "description": "Light vitamin-fortified sunflower cooking oil for everyday frying.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/600/728/0272/front_en.3.400.jpg",
    "keywords": [
      "oil",
      "sunflower oil",
      "fortune",
      "cooking oil"
    ]
  },
  {
    "id": "cat_rajma",
    "slug": "pure-grain-red-rajma-kidney-beans-1-kg",
    "name": "Red Rajma Kidney Beans",
    "category": "Atta, Rice & Dal",
    "subcategory": "Dals & Pulses",
    "brand": "Pure Grain",
    "unit": "1 kg",
    "description": "Wholesome dark red kidney beans for classic North Indian rajma chawal.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Kidney_beans.jpg/960px-Kidney_beans.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "rajma",
      "kidney beans",
      "dal",
      "pulses"
    ]
  },
  {
    "id": "cat_mdh_garam_masala",
    "slug": "mdh-mdh-garam-masala-100-g",
    "name": "MDH Garam Masala",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "MDH",
    "unit": "100 g",
    "description": "Classic blend of aromatic roasted Indian whole spices.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/216/700/0782/front_en.4.400.jpg",
    "keywords": [
      "garam masala",
      "mdh",
      "spice",
      "masala"
    ]
  },
  {
    "id": "cat_coriander_powder",
    "slug": "pure-spice-whole-coriander-seeds-sabut-dhania-200-g",
    "name": "Whole Coriander Seeds (Sabut Dhania)",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "Pure Spice",
    "unit": "200 g",
    "description": "Fragrant ground coriander seeds for base Indian gravies.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/d/d6/Coriander_Seeds._Coriander_is_Both_an_Herb_and_a_Spice..jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "dhania",
      "coriander seeds",
      "sabut dhania",
      "spice"
    ]
  },
  {
    "id": "cat_jeera_seeds",
    "slug": "pure-spice-whole-cumin-seeds-jeera-200-g",
    "name": "Whole Cumin Seeds (Jeera)",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "Pure Spice",
    "unit": "200 g",
    "description": "Earthy aromatic cumin seeds essential for daily dal tadka.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Seeds_of_Cumin.jpg/960px-Seeds_of_Cumin.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "jeera",
      "cumin",
      "whole spices"
    ]
  },
  {
    "id": "cat_green_cardamom",
    "slug": "pure-spice-whole-green-cardamom-elaichi-50-g",
    "name": "Whole Green Cardamom (Elaichi)",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "Pure Spice",
    "unit": "50 g",
    "description": "Bold fragrant green cardamom pods for chai, biryani, and mithai.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Black_and_green_cardamom.jpg/960px-Black_and_green_cardamom.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "elaichi",
      "cardamom",
      "whole spices"
    ]
  },
  {
    "id": "cat_black_pepper",
    "slug": "pure-spice-whole-black-peppercorns-kali-mirch-100-g",
    "name": "Whole Black Peppercorns (Kali Mirch)",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "Pure Spice",
    "unit": "100 g",
    "description": "Bold Tellicherry-style black peppercorns full of sharp warmth.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Black_peppercorns_with_mortar_and_pestle.jpg/960px-Black_peppercorns_with_mortar_and_pestle.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "kali mirch",
      "black pepper",
      "peppercorn",
      "spice"
    ]
  },
  {
    "id": "cat_tata_salt",
    "slug": "tata-tata-iodized-salt-1-kg",
    "name": "Tata Iodized Salt",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Salt, Sugar & Jaggery",
    "brand": "Tata",
    "unit": "1 kg",
    "description": "Vacuum-evaporated pure iodized table salt for daily nutrition.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/404/390/1015/front_en.34.400.jpg",
    "keywords": [
      "salt",
      "namak",
      "tata salt",
      "iodized"
    ]
  },
  {
    "id": "cat_white_sugar",
    "slug": "uttam-pure-refined-white-sugar-1-kg",
    "name": "Pure Refined White Sugar",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Salt, Sugar & Jaggery",
    "brand": "Uttam",
    "unit": "1 kg",
    "description": "Fine crystalline white sugar for chai, coffee, and desserts.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/3/3e/Sugar-Crystals-magnified.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "sugar",
      "cheeni",
      "shakkar"
    ]
  },
  {
    "id": "cat_jaggery",
    "slug": "organic-bharat-natural-sugarcane-jaggery-gud-500-g",
    "name": "Natural Sugarcane Jaggery (Gud)",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Salt, Sugar & Jaggery",
    "brand": "Organic Bharat",
    "unit": "500 g",
    "description": "Traditional chemical-free golden gud blocks rich in iron.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/54/A_Jaggery.JPG/960px-A_Jaggery.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "jaggery",
      "gud",
      "gur",
      "shakkar"
    ]
  },
  {
    "id": "cat_bournvita",
    "slug": "cadbury-cadbury-bournvita-chocolate-drink-500-g",
    "name": "Cadbury Bournvita Chocolate Drink",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Health & Milk Drinks",
    "brand": "Cadbury",
    "unit": "500 g",
    "description": "Malted chocolate nutrition mix enriched with Vitamin D and iron.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/762/220/223/7416/front_en.3.400.jpg",
    "keywords": [
      "bournvita",
      "cadbury",
      "chocolate milk",
      "health drink"
    ]
  },
  {
    "id": "cat_marie_gold",
    "slug": "britannia-britannia-marie-gold-biscuits-250-g",
    "name": "Britannia Marie Gold Biscuits",
    "category": "Snacks & Biscuits",
    "subcategory": "Biscuits & Cookies",
    "brand": "Britannia",
    "unit": "250 g",
    "description": "Light crunchy tea-time Marie biscuits low in fat.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/106/316/2914/front_en.3.400.jpg",
    "keywords": [
      "biscuit",
      "marie gold",
      "britannia",
      "tea biscuit"
    ]
  },
  {
    "id": "cat_lays_classic_salted",
    "slug": "lay-s-lay-s-classic-salted-potato-chips-50-g",
    "name": "Lay's Classic Salted Potato Chips",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Lay's",
    "unit": "50 g",
    "description": "Lightly salted golden crisp potato chips.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/149/110/1837/front_en.26.400.jpg",
    "keywords": [
      "chips",
      "lays",
      "salted",
      "snack"
    ]
  },
  {
    "id": "cat_5_star",
    "slug": "cadbury-cadbury-5-star-caramel-bar-40-g",
    "name": "Cadbury 5 Star Caramel Bar",
    "category": "Snacks & Biscuits",
    "subcategory": "Chocolates & Candies",
    "brand": "Cadbury",
    "unit": "40 g",
    "description": "Chewy caramel and nougat bar coated in smooth milk chocolate.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/762/220/231/8078/front_en.14.400.jpg",
    "keywords": [
      "chocolate",
      "5 star",
      "cadbury",
      "caramel"
    ]
  },
  {
    "id": "cat_penne_pasta",
    "slug": "borges-durum-wheat-penne-pasta-500-g",
    "name": "Durum Wheat Penne Pasta",
    "category": "Instant Foods & Sauces",
    "subcategory": "Noodles & Pasta",
    "brand": "Borges",
    "unit": "500 g",
    "description": "100% durum wheat semolina penne pasta for red or white sauce.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Cooked_dry_pasta.jpg/960px-Cooked_dry_pasta.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "pasta",
      "penne",
      "macaroni",
      "italian"
    ]
  },
  {
    "id": "cat_kissan_jam",
    "slug": "kissan-kissan-mixed-fruit-jam-500-g",
    "name": "Kissan Mixed Fruit Jam",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Kissan",
    "unit": "500 g",
    "description": "Easy-spread sweet jam crafted from eight real fruit pulps.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/103/083/1690/front_en.32.400.jpg",
    "keywords": [
      "jam",
      "fruit jam",
      "kissan",
      "spread",
      "breakfast"
    ]
  },
  {
    "id": "cat_nutella",
    "slug": "nutella-nutella-hazelnut-cocoa-spread-350-g",
    "name": "Nutella Hazelnut Cocoa Spread",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Nutella",
    "unit": "350 g",
    "description": "Creamy roasted hazelnut and cocoa spread for bread, crepes, and waffles.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/000/008/017/7173/front_en.511.400.jpg",
    "keywords": [
      "nutella",
      "chocolate spread",
      "hazelnut",
      "spread"
    ]
  },
  {
    "id": "cat_peanut_butter",
    "slug": "sundrop-sundrop-creamy-peanut-butter-462-g",
    "name": "Sundrop Creamy Peanut Butter",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Sundrop",
    "unit": "462 g",
    "description": "Protein-packed smooth roasted peanut spread.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/151/214/4805/front_en.13.400.jpg",
    "keywords": [
      "peanut butter",
      "sundrop",
      "spread",
      "protein"
    ]
  },
  {
    "id": "cat_quaker_oats",
    "slug": "quaker-quaker-wholegrain-rolled-oats-1-kg",
    "name": "Quaker Wholegrain Rolled Oats",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Quaker",
    "unit": "1 kg",
    "description": "100% wholegrain oats rich in soluble fibre for porridge and smoothies.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/500/010/847/8119/front_en.88.400.jpg",
    "keywords": [
      "oats",
      "quaker",
      "breakfast",
      "rolled oats"
    ]
  },
  {
    "id": "cat_dettol_soap",
    "slug": "dettol-dettol-original-germ-protection-soap-3-x-125-g",
    "name": "Dettol Original Germ Protection Soap",
    "category": "Personal Care",
    "subcategory": "Bath & Body",
    "brand": "Dettol",
    "unit": "3 x 125 g",
    "description": "Antibacterial bathing soap bar with classic pine fragrance.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/000/005/015/8980/front_en.3.400.jpg",
    "keywords": [
      "soap",
      "dettol",
      "bath soap",
      "bathing bar"
    ]
  },
  {
    "id": "cat_colgate_toothpaste",
    "slug": "colgate-colgate-strong-teeth-toothpaste-200-g",
    "name": "Colgate Strong Teeth Toothpaste",
    "category": "Personal Care",
    "subcategory": "Oral Care",
    "brand": "Colgate",
    "unit": "200 g",
    "description": "Calcium-boosted anticavity toothpaste for fresh breath and strong teeth.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/131/476/5352/front_en.11.400.jpg",
    "keywords": [
      "toothpaste",
      "colgate",
      "oral care",
      "dental"
    ]
  },
  {
    "id": "cat_dabur_red",
    "slug": "dabur-dabur-red-ayurvedic-toothpaste-200-g",
    "name": "Dabur Red Ayurvedic Toothpaste",
    "category": "Personal Care",
    "subcategory": "Oral Care",
    "brand": "Dabur",
    "unit": "200 g",
    "description": "Ayurvedic formula with clove, pudina, and tomar for gum care.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/120/702/7253/front_en.18.400.jpg",
    "keywords": [
      "toothpaste",
      "dabur red",
      "ayurvedic",
      "oral care"
    ]
  },
  {
    "id": "cat_clinic_plus",
    "slug": "clinic-plus-clinic-plus-strong-long-health-shampoo-340-ml",
    "name": "Clinic Plus Strong & Long Health Shampoo",
    "category": "Personal Care",
    "subcategory": "Hair Care",
    "brand": "Clinic Plus",
    "unit": "340 ml",
    "description": "Milk protein shampoo that nourishes and strengthens hair.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/910/604/1875/front_en.11.400.jpg",
    "keywords": [
      "shampoo",
      "clinic plus",
      "hair care"
    ]
  },
  {
    "id": "cat_dove_shampoo",
    "slug": "dove-dove-intense-repair-shampoo-340-ml",
    "name": "Dove Intense Repair Shampoo",
    "category": "Personal Care",
    "subcategory": "Hair Care",
    "brand": "Dove",
    "unit": "340 ml",
    "description": "Nutri-keratin repair shampoo for smooth damage-protected hair.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/885/193/222/7704/front_en.7.400.jpg",
    "keywords": [
      "shampoo",
      "dove",
      "hair care"
    ]
  },
  {
    "id": "cat_dettol_handwash",
    "slug": "dettol-dettol-original-liquid-handwash-pump-200-ml",
    "name": "Dettol Original Liquid Handwash Pump",
    "category": "Personal Care",
    "subcategory": "Handwash & Hygiene",
    "brand": "Dettol",
    "unit": "200 ml",
    "description": "Hygienic pH-balanced liquid hand soap protecting against bacteria.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/139/632/4584/front_en.9.400.jpg",
    "keywords": [
      "handwash",
      "hand wash",
      "dettol",
      "soap"
    ]
  },
  {
    "id": "cat_nivea_cream",
    "slug": "nivea-nivea-soft-light-moisturising-cream-100-ml",
    "name": "Nivea Soft Light Moisturising Cream",
    "category": "Personal Care",
    "subcategory": "Skin & Body Care",
    "brand": "Nivea",
    "unit": "100 ml",
    "description": "Fast-absorbing daily cream enriched with Vitamin E and jojoba oil.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/400/580/889/0576/front_en.42.400.jpg",
    "keywords": [
      "cream",
      "moisturiser",
      "nivea",
      "skin care"
    ]
  },
  {
    "id": "cat_surf_excel",
    "slug": "surf-excel-surf-excel-quick-wash-detergent-powder-1-kg",
    "name": "Surf Excel Quick Wash Detergent Powder",
    "category": "Home & Cleaning",
    "subcategory": "Laundry Care",
    "brand": "Surf Excel",
    "unit": "1 kg",
    "description": "Fast-action stain removal washing powder with low foam for easy rinse.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/910/602/6346/front_en.8.400.jpg",
    "keywords": [
      "detergent",
      "surf excel",
      "washing powder",
      "laundry"
    ]
  },
  {
    "id": "cat_ariel_detergent",
    "slug": "ariel-ariel-complete-detergent-powder-1-kg",
    "name": "Ariel Complete Detergent Powder",
    "category": "Home & Cleaning",
    "subcategory": "Laundry Care",
    "brand": "Ariel",
    "unit": "1 kg",
    "description": "Tough stain-fighting enzyme washing powder for hand & machine wash.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/870/021/611/0938/front_fr.3.400.jpg",
    "keywords": [
      "detergent",
      "ariel",
      "washing powder",
      "laundry"
    ]
  },
  {
    "id": "cat_comfort_conditioner",
    "slug": "comfort-comfort-after-wash-fabric-conditioner-860-ml",
    "name": "Comfort After Wash Fabric Conditioner",
    "category": "Home & Cleaning",
    "subcategory": "Laundry Care",
    "brand": "Comfort",
    "unit": "860 ml",
    "description": "Morning fresh fabric softener leaving clothes silky and fragrant.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/103/080/3642/front_en.3.400.jpg",
    "keywords": [
      "fabric conditioner",
      "comfort",
      "laundry"
    ]
  },
  {
    "id": "cat_vim_bar",
    "slug": "vim-vim-dishwash-bar-300-g",
    "name": "Vim Dishwash Bar",
    "category": "Home & Cleaning",
    "subcategory": "Dishwash & Kitchen",
    "brand": "Vim",
    "unit": "300 g",
    "description": "Anti-smudge lemon power utensil cleaning bar with plastic tray.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/103/053/5697/front_en.21.400.jpg",
    "keywords": [
      "dishwash",
      "vim bar",
      "utensil"
    ]
  },
  {
    "id": "cat_lizol_citrus",
    "slug": "lizol-lizol-disinfectant-surface-cleaner-citrus-975-ml",
    "name": "Lizol Disinfectant Surface Cleaner Citrus",
    "category": "Home & Cleaning",
    "subcategory": "Floor & Surface Cleaners",
    "brand": "Lizol",
    "unit": "975 ml",
    "description": "Kills 99.9% germs while leaving floors sparkling with citrus scent.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/139/611/7384/front_en.3.400.jpg",
    "keywords": [
      "floor cleaner",
      "lizol",
      "disinfectant",
      "phenyl"
    ]
  },
  {
    "id": "cat_harpic_toilet",
    "slug": "harpic-harpic-power-plus-toilet-cleaner-1-l",
    "name": "Harpic Power Plus Toilet Cleaner",
    "category": "Home & Cleaning",
    "subcategory": "Floor & Surface Cleaners",
    "brand": "Harpic",
    "unit": "1 L",
    "description": "Thick disinfectant formula removing stubborn stains and limescale.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/139/615/1005/front_en.14.400.jpg",
    "keywords": [
      "toilet cleaner",
      "harpic",
      "bathroom cleaner"
    ]
  },
  {
    "id": "cat_facial_tissues",
    "slug": "origami-soft-2-ply-facial-tissue-box-100-pulls",
    "name": "Soft 2-Ply Facial Tissue Box",
    "category": "Household & Stationery",
    "subcategory": "Paper & Disposables",
    "brand": "Origami",
    "unit": "100 pulls",
    "description": "Gentle hygienic soft facial tissues for home, desk, and car.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/e/e8/Box_tissue.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "tissue",
      "facial tissue",
      "napkin"
    ]
  },
  {
    "id": "cat_duracell_aa",
    "slug": "duracell-duracell-alkaline-aa-batteries-4-pcs",
    "name": "Duracell Alkaline AA Batteries",
    "category": "Household & Stationery",
    "subcategory": "Batteries & Essentials",
    "brand": "Duracell",
    "unit": "4 pcs",
    "description": "Long-lasting alkaline AA cells for remotes, clocks, and wireless mice.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Duracell_AA_batteries.JPG/960px-Duracell_AA_batteries.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "battery",
      "batteries",
      "aa battery",
      "duracell"
    ]
  },
  {
    "id": "cat_notebook",
    "slug": "classmate-single-line-ruled-long-notebook-172-pages",
    "name": "Single-Line Ruled Long Notebook",
    "category": "Household & Stationery",
    "subcategory": "Stationery",
    "brand": "Classmate",
    "unit": "172 pages",
    "description": "Crisp smooth-writing ruled register notebook for school and home.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Notebook.jpg/960px-Notebook.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "notebook",
      "register",
      "copy",
      "stationery"
    ]
  },
  {
    "id": "cat_ball_pens",
    "slug": "reynolds-smooth-blue-ballpoint-pens-pack-5-pcs",
    "name": "Smooth Blue Ballpoint Pens Pack",
    "category": "Household & Stationery",
    "subcategory": "Stationery",
    "brand": "Reynolds",
    "unit": "5 pcs",
    "description": "Clean smudge-free blue ink pens for daily study and office writing.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Ballpoint_Pen.jpg/960px-Ballpoint_Pen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "pen",
      "ball pen",
      "blue pen",
      "stationery"
    ]
  },
  {
    "id": "cat_mother_dairy_curd",
    "slug": "mother-dairy-mother-dairy-classic-curd-400-g",
    "name": "Mother Dairy Classic Curd",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Milk & Curd",
    "brand": "Mother Dairy",
    "unit": "400 g",
    "description": "Fresh homestyle dahi made from pure pasteurised milk.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/092/108/621/5372/front_en.3.400.jpg",
    "keywords": [
      "curd",
      "dahi",
      "mother dairy",
      "yogurt"
    ]
  },
  {
    "id": "cat_amul_butter_100",
    "slug": "amul-amul-pasteurised-butter-100-g",
    "name": "Amul Pasteurised Butter",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Butter & Cream",
    "brand": "Amul",
    "unit": "100 g",
    "description": "India’s iconic salted pasteurised table butter.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/201/0030/front_en.7.400.jpg",
    "keywords": [
      "butter",
      "makhan",
      "amul butter",
      "salted butter"
    ]
  },
  {
    "id": "cat_amul_fresh_cream",
    "slug": "amul-amul-fresh-cream-250-ml",
    "name": "Amul Fresh Cream",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Butter & Cream",
    "brand": "Amul",
    "unit": "250 ml",
    "description": "Low-fat UHT sterilised fresh cream for rich gravies and desserts.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/215/1863/front_en.6.400.jpg",
    "keywords": [
      "cream",
      "fresh cream",
      "malai",
      "amul"
    ]
  },
  {
    "id": "cat_aashirvaad_atta",
    "slug": "aashirvaad-aashirvaad-shudh-chakki-atta-5-kg",
    "name": "Aashirvaad Shudh Chakki Atta",
    "category": "Atta, Rice & Dal",
    "subcategory": "Atta & Flours",
    "brand": "Aashirvaad",
    "unit": "5 kg",
    "description": "100% whole wheat chakki-ground atta for soft rotis.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/908/100/7262/front_en.3.400.jpg",
    "keywords": [
      "atta",
      "aata",
      "wheat flour",
      "aashirvaad",
      "chakki"
    ]
  },
  {
    "id": "cat_aashirvaad_select",
    "slug": "aashirvaad-aashirvaad-select-sharbati-atta-5-kg",
    "name": "Aashirvaad Select Sharbati Atta",
    "category": "Atta, Rice & Dal",
    "subcategory": "Atta & Flours",
    "brand": "Aashirvaad",
    "unit": "5 kg",
    "description": "Premium Madhya Pradesh Sharbati wheat flour for fluffy chapatis.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/172/512/1228/front_en.17.400.jpg",
    "keywords": [
      "atta",
      "sharbati",
      "aashirvaad",
      "wheat flour"
    ]
  },
  {
    "id": "cat_besan",
    "slug": "tata-sampann-tata-sampann-chana-dal-besan-500-g",
    "name": "Tata Sampann Chana Dal Besan",
    "category": "Atta, Rice & Dal",
    "subcategory": "Atta & Flours",
    "brand": "Tata Sampann",
    "unit": "500 g",
    "description": "100% chana dal gram flour for pakoras, chilla, and sweets.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/404/392/6728/front_en.3.400.jpg",
    "keywords": [
      "besan",
      "gram flour",
      "tata sampann"
    ]
  },
  {
    "id": "cat_daawat_basmati",
    "slug": "daawat-daawat-rozana-super-basmati-rice-1-kg",
    "name": "Daawat Rozana Super Basmati Rice",
    "category": "Atta, Rice & Dal",
    "subcategory": "Rice & Poha",
    "brand": "Daawat",
    "unit": "1 kg",
    "description": "Everyday fragrant basmati rice with fluffy non-sticky grains.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/153/700/7116/front_en.3.400.jpg",
    "keywords": [
      "rice",
      "basmati",
      "daawat",
      "rozana",
      "chawal"
    ]
  },
  {
    "id": "cat_moong_dal",
    "slug": "tata-sampann-tata-sampann-unpolished-yellow-moong-dal-1-kg",
    "name": "Tata Sampann Unpolished Yellow Moong Dal",
    "category": "Atta, Rice & Dal",
    "subcategory": "Dals & Pulses",
    "brand": "Tata Sampann",
    "unit": "1 kg",
    "description": "Split yellow moong lentils easy to digest for khichdi and dal.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/404/392/6322/front_en.3.400.jpg",
    "keywords": [
      "dal",
      "moong dal",
      "tata sampann",
      "pulses"
    ]
  },
  {
    "id": "cat_kabuli_chana",
    "slug": "pure-grain-kabuli-chana-white-chickpeas-500-g",
    "name": "Kabuli Chana (White Chickpeas)",
    "category": "Atta, Rice & Dal",
    "subcategory": "Dals & Pulses",
    "brand": "Pure Grain",
    "unit": "500 g",
    "description": "Plump white chickpeas for chole, hummus, and salads.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/3/3d/Chickpea.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "chana",
      "chole",
      "chickpeas",
      "kabuli chana"
    ]
  },
  {
    "id": "cat_fortune_mustard",
    "slug": "fortune-fortune-kachi-ghani-pure-mustard-oil-1-l",
    "name": "Fortune Kachi Ghani Pure Mustard Oil",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Cooking Oils & Ghee",
    "brand": "Fortune",
    "unit": "1 L",
    "description": "Traditional pungent cold-pressed sarson tel for authentic Indian dishes.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/490/640/000/9444/front_en.3.400.jpg",
    "keywords": [
      "oil",
      "mustard oil",
      "sarson",
      "fortune",
      "kachi ghani"
    ]
  },
  {
    "id": "cat_saffola_gold",
    "slug": "saffola-saffola-gold-blended-cooking-oil-1-l",
    "name": "Saffola Gold Blended Cooking Oil",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Cooking Oils & Ghee",
    "brand": "Saffola",
    "unit": "1 L",
    "description": "Heart-friendly rice bran & sunflower oil blend with Losorb technology.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/108/815/5458/front_en.3.400.jpg",
    "keywords": [
      "oil",
      "saffola",
      "cooking oil",
      "refined oil"
    ]
  },
  {
    "id": "cat_amul_ghee",
    "slug": "amul-amul-pure-cow-ghee-500-ml",
    "name": "Amul Pure Cow Ghee",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Cooking Oils & Ghee",
    "brand": "Amul",
    "unit": "500 ml",
    "description": "Rich granular pure ghee made from fresh milk cream.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/203/0366/front_en.6.400.jpg",
    "keywords": [
      "ghee",
      "cow ghee",
      "amul",
      "clarified butter"
    ]
  },
  {
    "id": "cat_everest_mirch",
    "slug": "everest-everest-tikhalal-chilli-powder-200-g",
    "name": "Everest Tikhalal Chilli Powder",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "Everest",
    "unit": "200 g",
    "description": "Rich natural red colour and sharp heat for curries and tadka.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/178/639/2018/front_en.4.400.jpg",
    "keywords": [
      "chilli powder",
      "lal mirch",
      "everest",
      "spice"
    ]
  },
  {
    "id": "cat_mdh_kitchen_king",
    "slug": "mdh-mdh-kitchen-king-masala-100-g",
    "name": "MDH Kitchen King Masala",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "MDH",
    "unit": "100 g",
    "description": "All-purpose vegetable and paneer curry spice mix.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/216/700/0102/front_en.17.400.jpg",
    "keywords": [
      "kitchen king",
      "mdh",
      "masala",
      "spice"
    ]
  },
  {
    "id": "cat_tata_tea_gold",
    "slug": "tata-tea-tata-tea-gold-500-g",
    "name": "Tata Tea Gold",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Tea & Coffee",
    "brand": "Tata Tea",
    "unit": "500 g",
    "description": "Rich Assam CTC blend with 15% gently rolled long aroma leaves.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/105/200/3723/front_en.4.400.jpg",
    "keywords": [
      "tea",
      "chai",
      "tata tea gold",
      "patta"
    ]
  },
  {
    "id": "cat_red_label",
    "slug": "brooke-bond-brooke-bond-red-label-tea-500-g",
    "name": "Brooke Bond Red Label Tea",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Tea & Coffee",
    "brand": "Brooke Bond",
    "unit": "500 g",
    "description": "Strong brisk CTC leaf tea crafted for classic Indian milk chai.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/103/087/7179/front_en.3.400.jpg",
    "keywords": [
      "tea",
      "chai",
      "red label",
      "brooke bond"
    ]
  },
  {
    "id": "cat_taj_mahal_tea",
    "slug": "taj-mahal-brooke-bond-taj-mahal-tea-bags-25-bags",
    "name": "Brooke Bond Taj Mahal Tea Bags",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Tea & Coffee",
    "brand": "Taj Mahal",
    "unit": "25 bags",
    "description": "Rich balanced flavour and fine aroma from upper Assam gardens.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/103/068/1547/front_en.3.400.jpg",
    "keywords": [
      "tea",
      "chai",
      "taj mahal tea"
    ]
  },
  {
    "id": "cat_nescafe_classic",
    "slug": "nescafe-nescafe-classic-instant-coffee-90-g",
    "name": "Nescafe Classic Instant Coffee",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Tea & Coffee",
    "brand": "Nescafe",
    "unit": "90 g",
    "description": "100% pure roasted coffee granules for instant hot or iced coffee.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/000/008/900/9949/front_en.4.400.jpg",
    "keywords": [
      "coffee",
      "nescafe",
      "instant coffee"
    ]
  },
  {
    "id": "cat_bru_instant",
    "slug": "bru-bru-instant-coffee-chicory-100-g",
    "name": "Bru Instant Coffee & Chicory",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Tea & Coffee",
    "brand": "Bru",
    "unit": "100 g",
    "description": "Aromatic South Indian blend of roasted coffee beans and chicory.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/910/604/5439/front_en.3.400.jpg",
    "keywords": [
      "coffee",
      "bru",
      "instant coffee"
    ]
  },
  {
    "id": "cat_sprite",
    "slug": "sprite-sprite-lemon-lime-soft-drink-750-ml",
    "name": "Sprite Lemon-Lime Soft Drink",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Sprite",
    "unit": "750 ml",
    "description": "Clean crisp lemon-lime carbonated refresher.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/394/876/403/2271/front_en.48.400.jpg",
    "keywords": [
      "sprite",
      "cold drink",
      "lemon",
      "soda"
    ]
  },
  {
    "id": "cat_thums_up",
    "slug": "thums-up-thums-up-strong-cola-750-ml",
    "name": "Thums Up Strong Cola",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Thums Up",
    "unit": "750 ml",
    "description": "Bold fizzy strong-taste cola soft drink.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/394/876/404/2508/front_en.3.400.jpg",
    "keywords": [
      "thums up",
      "cola",
      "cold drink"
    ]
  },
  {
    "id": "cat_tropicana_orange",
    "slug": "tropicana-tropicana-100-orange-juice-1-l",
    "name": "Tropicana 100% Orange Juice",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Tropicana",
    "unit": "1 L",
    "description": "Pure citrus orange juice for breakfast and hydration.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/208/001/3029/front_en.20.400.jpg",
    "keywords": [
      "juice",
      "orange juice",
      "tropicana"
    ]
  },
  {
    "id": "cat_horlicks",
    "slug": "horlicks-horlicks-classic-malt-drink-500-g",
    "name": "Horlicks Classic Malt Drink",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Health & Milk Drinks",
    "brand": "Horlicks",
    "unit": "500 g",
    "description": "Wheat and malted barley nutritional milk beverage.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/103/080/7213/front_en.8.400.jpg",
    "keywords": [
      "horlicks",
      "malt",
      "health drink"
    ]
  },
  {
    "id": "cat_oreo_vanilla",
    "slug": "cadbury-oreo-oreo-original-vanilla-creme-biscuits-120-g",
    "name": "Oreo Original Vanilla Creme Biscuits",
    "category": "Snacks & Biscuits",
    "subcategory": "Biscuits & Cookies",
    "brand": "Cadbury Oreo",
    "unit": "120 g",
    "description": "Crunchy cocoa sandwich biscuits with smooth vanilla creme filling.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/762/220/225/2419/front_en.8.400.jpg",
    "keywords": [
      "biscuit",
      "oreo",
      "cookies",
      "chocolate"
    ]
  },
  {
    "id": "cat_bikaji_bhujia",
    "slug": "bikaji-bikaji-bikaneri-bhujia-200-g",
    "name": "Bikaji Bikaneri Bhujia",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Bikaji",
    "unit": "200 g",
    "description": "Authentic spicy Bikaneri bhujia with crunchy texture.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/595/000/3434/front_en.3.400.jpg",
    "keywords": [
      "bhujia",
      "bikaji",
      "namkeen",
      "snack"
    ]
  },
  {
    "id": "cat_kitkat",
    "slug": "nestle-nestle-kitkat-crispy-wafer-bar-38-5-g",
    "name": "Nestle KitKat Crispy Wafer Bar",
    "category": "Snacks & Biscuits",
    "subcategory": "Chocolates & Candies",
    "brand": "Nestle",
    "unit": "38.5 g",
    "description": "Four crisp wafer fingers covered in smooth milk chocolate.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/467/345/536/4216/front_en.3.400.jpg",
    "keywords": [
      "chocolate",
      "kitkat",
      "nestle",
      "wafer"
    ]
  },
  {
    "id": "cat_maggi_noodles",
    "slug": "maggi-maggi-2-minute-masala-noodles-4-pack-280-g",
    "name": "Maggi 2-Minute Masala Noodles (4-Pack)",
    "category": "Instant Foods & Sauces",
    "subcategory": "Noodles & Pasta",
    "brand": "Maggi",
    "unit": "280 g",
    "description": "India’s classic instant masala noodles with tastemaker spice sachet.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/105/802/3800/front_en.3.400.jpg",
    "keywords": [
      "noodles",
      "maggi",
      "instant noodles",
      "masala"
    ]
  },
  {
    "id": "cat_yippee_noodles",
    "slug": "sunfeast-sunfeast-yippee-magic-masala-noodles-240-g",
    "name": "Sunfeast YiPPee! Magic Masala Noodles",
    "category": "Instant Foods & Sauces",
    "subcategory": "Noodles & Pasta",
    "brand": "Sunfeast",
    "unit": "240 g",
    "description": "Long non-sticky instant noodles packed with real vegetable bits.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/908/100/5251/front_en.16.400.jpg",
    "keywords": [
      "noodles",
      "yippee",
      "sunfeast",
      "instant noodles"
    ]
  },
  {
    "id": "cat_kelloggs_corn_flakes",
    "slug": "kellogg-s-kellogg-s-original-corn-flakes-475-g",
    "name": "Kellogg's Original Corn Flakes",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Kellogg's",
    "unit": "475 g",
    "description": "Golden crunchy toasted corn flakes fortified with iron and B vitamins.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/615/400/010/1022/front_en.10.400.jpg",
    "keywords": [
      "corn flakes",
      "cereal",
      "kelloggs",
      "breakfast"
    ]
  },
  {
    "id": "cat_dove_soap",
    "slug": "dove-dove-cream-beauty-bathing-bar-3-x-100-g",
    "name": "Dove Cream Beauty Bathing Bar",
    "category": "Personal Care",
    "subcategory": "Bath & Body",
    "brand": "Dove",
    "unit": "3 x 100 g",
    "description": "Moisturising bathing bar with 1/4 moisturising cream for soft skin.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/103/083/3960/front_en.3.400.jpg",
    "keywords": [
      "soap",
      "dove",
      "bathing bar",
      "moisturising"
    ]
  },
  {
    "id": "cat_vaseline_lotion",
    "slug": "vaseline-vaseline-intensive-care-cream-100-ml",
    "name": "Vaseline Intensive Care Cream",
    "category": "Personal Care",
    "subcategory": "Skin & Body Care",
    "brand": "Vaseline",
    "unit": "100 ml",
    "description": "Non-greasy deep restoring moisture for dry skin.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/103/097/1839/front_en.25.400.jpg",
    "keywords": [
      "lotion",
      "cream",
      "vaseline",
      "moisturiser"
    ]
  },
  {
    "id": "cat_vim_gel",
    "slug": "vim-vim-lemon-concentrated-dishwash-gel-750-ml",
    "name": "Vim Lemon Concentrated Dishwash Gel",
    "category": "Home & Cleaning",
    "subcategory": "Dishwash & Kitchen",
    "brand": "Vim",
    "unit": "750 ml",
    "description": "Real lemon-power liquid dish gel that cuts tough grease quickly.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/103/088/9875/front_en.5.400.jpg",
    "keywords": [
      "dishwash",
      "vim",
      "utensil cleaner",
      "kitchen"
    ]
  },
  {
    "id": "cat_kitchen_towels",
    "slug": "origami-absorbent-paper-kitchen-towel-roll-2-rolls",
    "name": "Absorbent Paper Kitchen Towel Roll",
    "category": "Household & Stationery",
    "subcategory": "Paper & Disposables",
    "brand": "Origami",
    "unit": "2 rolls",
    "description": "Food-grade 2-ply paper towels for absorbing excess oil and wiping counters.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/8/86/Roll_of_paper_towels_standing_on_toilet-paper_holder.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "kitchen towel",
      "paper towel",
      "tissue",
      "napkin"
    ]
  },
  {
    "id": "cat_aluminium_foil",
    "slug": "freshwrap-food-grade-aluminium-foil-roll-9-m",
    "name": "Food-Grade Aluminium Foil Roll",
    "category": "Household & Stationery",
    "subcategory": "Paper & Disposables",
    "brand": "FreshWrap",
    "unit": "9 m",
    "description": "Clean kitchen foil wrap to keep rotis, parathas, and tiffins warm.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/5/55/A_roll_of_aluminum_foil.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "aluminium foil",
      "foil",
      "wrapping",
      "tiffin"
    ]
  },
  {
    "id": "cat_chana_dal",
    "slug": "tata-sampann-tata-sampann-unpolished-chana-dal-1-kg",
    "name": "Tata Sampann Unpolished Chana Dal",
    "category": "Atta, Rice & Dal",
    "subcategory": "Dals & Pulses",
    "brand": "Tata Sampann",
    "unit": "1 kg",
    "description": "Sweet nutty split Bengal gram rich in protein and fibre.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/404/392/6629/front_en.5.400.jpg",
    "keywords": [
      "dal",
      "chana dal",
      "tata sampann",
      "pulses"
    ]
  },
  {
    "id": "cat_toor_dal",
    "slug": "tata-sampann-tata-sampann-unpolished-toor-dal-1-kg",
    "name": "Tata Sampann Unpolished Toor Dal",
    "category": "Atta, Rice & Dal",
    "subcategory": "Dals & Pulses",
    "brand": "Tata Sampann",
    "unit": "1 kg",
    "description": "Protein-rich unpolished arhar / toor lentils without artificial polish.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/074/693/588/5595/front_en.4.400.jpg",
    "keywords": [
      "dal",
      "toor dal",
      "arhar",
      "tata sampann",
      "pulses"
    ]
  },
  {
    "id": "cat_amul_cheese_slices",
    "slug": "amul-amul-processed-cheese-slices-200-g",
    "name": "Amul Processed Cheese Slices",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Paneer & Cheese",
    "brand": "Amul",
    "unit": "200 g",
    "description": "Individually wrapped cheddar-blend cheese slices for sandwiches.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/200/000/013/6641/front_en.4.400.jpg",
    "keywords": [
      "cheese",
      "cheese slices",
      "amul"
    ]
  },
  {
    "id": "cat_amul_cheese_block",
    "slug": "amul-amul-processed-cheese-cubes-200-g",
    "name": "Amul Processed Cheese Cubes",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Paneer & Cheese",
    "brand": "Amul",
    "unit": "200 g",
    "description": "Classic processed Amul cheese ideal for snacks and grating.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/126/202/0411/front_en.3.400.jpg",
    "keywords": [
      "cheese",
      "amul",
      "cheese block"
    ]
  },
  {
    "id": "cat_mother_dairy_milk",
    "slug": "mother-dairy-mother-dairy-toned-milk-1-l",
    "name": "Mother Dairy Toned Milk",
    "category": "Dairy, Bread & Eggs",
    "subcategory": "Milk & Curd",
    "brand": "Mother Dairy",
    "unit": "1 L",
    "description": "Fresh rich full cream milk for tea, curd, and desserts.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/164/892/1325/front_en.3.400.jpg",
    "keywords": [
      "milk",
      "mother dairy",
      "doodh"
    ]
  },
  {
    "id": "cat_fortune_biryani_rice",
    "slug": "fortune-fortune-rozana-basmati-rice-1-kg",
    "name": "Fortune Rozana Basmati Rice",
    "category": "Atta, Rice & Dal",
    "subcategory": "Rice & Poha",
    "brand": "Fortune",
    "unit": "1 kg",
    "description": "Extra-long slender basmati rice aged for fluffy biryani.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/600/728/7883/front_en.4.400.jpg",
    "keywords": [
      "rice",
      "basmati",
      "fortune",
      "biryani"
    ]
  },
  {
    "id": "cat_india_gate_basmati",
    "slug": "india-gate-india-gate-basmati-rice-classic-1-kg",
    "name": "India Gate Basmati Rice Classic",
    "category": "Atta, Rice & Dal",
    "subcategory": "Rice & Poha",
    "brand": "India Gate",
    "unit": "1 kg",
    "description": "Aromatic extra-long grain aged basmati rice.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/069/022/530/1244/front_en.9.400.jpg",
    "keywords": [
      "rice",
      "basmati",
      "india gate"
    ]
  },
  {
    "id": "cat_fortune_atta",
    "slug": "fortune-fortune-chakki-fresh-atta-5-kg",
    "name": "Fortune Chakki Fresh Atta",
    "category": "Atta, Rice & Dal",
    "subcategory": "Atta & Flours",
    "brand": "Fortune",
    "unit": "5 kg",
    "description": "100% whole wheat chakki-ground atta.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/600/728/9139/front_en.3.400.jpg",
    "keywords": [
      "atta",
      "fortune",
      "wheat flour"
    ]
  },
  {
    "id": "cat_patanjali_ghee",
    "slug": "patanjali-patanjali-cow-ghee-500-ml",
    "name": "Patanjali Cow Ghee",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Cooking Oils & Ghee",
    "brand": "Patanjali",
    "unit": "500 ml",
    "description": "Traditional golden cow ghee for daily cooking.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/442/270/0215/front_en.3.400.jpg",
    "keywords": [
      "ghee",
      "patanjali",
      "cow ghee"
    ]
  },
  {
    "id": "cat_everest_pav_bhaji",
    "slug": "everest-everest-pav-bhaji-masala-100-g",
    "name": "Everest Pav Bhaji Masala",
    "category": "Oils, Ghee & Masala",
    "subcategory": "Spices & Masalas",
    "brand": "Everest",
    "unit": "100 g",
    "description": "Tangy authentic Mumbai-style street pav bhaji spice mix.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/394/878/607/1005/front_en.4.400.jpg",
    "keywords": [
      "pav bhaji",
      "everest",
      "masala"
    ]
  },
  {
    "id": "cat_coca_cola",
    "slug": "coca-cola-coca-cola-original-soft-drink-750-ml",
    "name": "Coca-Cola Original Soft Drink",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Coca-Cola",
    "unit": "750 ml",
    "description": "Crisp sparkling classic cola beverage.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/544/900/005/4227/front_en.563.400.jpg",
    "keywords": [
      "coke",
      "coca cola",
      "soft drink"
    ]
  },
  {
    "id": "cat_pepsi",
    "slug": "pepsi-pepsi-black-regular-cola-750-ml",
    "name": "Pepsi Black / Regular Cola",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Pepsi",
    "unit": "750 ml",
    "description": "Chilled refreshing cola soft drink.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/87156836/front_en.9.400.jpg",
    "keywords": [
      "pepsi",
      "cola",
      "cold drink"
    ]
  },
  {
    "id": "cat_real_mixed_fruit",
    "slug": "real-real-fruit-power-mixed-fruit-juice-1-l",
    "name": "Real Fruit Power Mixed Fruit Juice",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Real",
    "unit": "1 L",
    "description": "Blend of tropical fruits with Vitamin C.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/188/804/0350/front_en.45.400.jpg",
    "keywords": [
      "juice",
      "real",
      "mixed fruit"
    ]
  },
  {
    "id": "cat_maaza_mango",
    "slug": "maaza-maaza-original-mango-drink-600-ml",
    "name": "Maaza Original Mango Drink",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Maaza",
    "unit": "600 ml",
    "description": "Thick luscious Alphonso mango fruit drink.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/176/417/5022/front_en.12.400.jpg",
    "keywords": [
      "maaza",
      "mango",
      "juice",
      "drink"
    ]
  },
  {
    "id": "cat_frooti_mango",
    "slug": "parle-agro-frooti-mango-drink-200-ml",
    "name": "Frooti Mango Drink",
    "category": "Tea, Coffee & Beverages",
    "subcategory": "Cold Drinks & Juices",
    "brand": "Parle Agro",
    "unit": "200 ml",
    "description": "Sweet refreshing mango juice drink.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/257/910/3170/front_en.69.400.jpg",
    "keywords": [
      "frooti",
      "mango",
      "juice"
    ]
  },
  {
    "id": "cat_parle_g",
    "slug": "parle-parle-g-original-gluco-biscuits-250-g",
    "name": "Parle-G Original Gluco Biscuits",
    "category": "Snacks & Biscuits",
    "subcategory": "Biscuits & Cookies",
    "brand": "Parle",
    "unit": "250 g",
    "description": "Classic glucose biscuits ideal with chai.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/171/910/0956/front_en.8.400.jpg",
    "keywords": [
      "biscuit",
      "parle g",
      "parle-g"
    ]
  },
  {
    "id": "cat_good_day",
    "slug": "britannia-britannia-good-day-cookies-200-g",
    "name": "Britannia Good Day Cookies",
    "category": "Snacks & Biscuits",
    "subcategory": "Biscuits & Cookies",
    "brand": "Britannia",
    "unit": "200 g",
    "description": "Rich crisp baked cookies from Britannia.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/106/315/8078/front_en.5.400.jpg",
    "keywords": [
      "biscuit",
      "good day",
      "britannia",
      "cookies"
    ]
  },
  {
    "id": "cat_dark_fantasy",
    "slug": "sunfeast-sunfeast-dark-fantasy-choco-fills-150-g",
    "name": "Sunfeast Dark Fantasy Choco Fills",
    "category": "Snacks & Biscuits",
    "subcategory": "Biscuits & Cookies",
    "brand": "Sunfeast",
    "unit": "150 g",
    "description": "Rich baked cookies filled with molten chocolate.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/172/501/5886/front_en.31.400.jpg",
    "keywords": [
      "biscuit",
      "dark fantasy",
      "sunfeast"
    ]
  },
  {
    "id": "cat_bourbon",
    "slug": "britannia-britannia-bourbon-chocolate-cream-biscuits-150-g",
    "name": "Britannia Bourbon Chocolate Cream Biscuits",
    "category": "Snacks & Biscuits",
    "subcategory": "Biscuits & Cookies",
    "brand": "Britannia",
    "unit": "150 g",
    "description": "Rich chocolate cream sandwich biscuits dusted with sugar.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/394/806/313/9213/front_en.5.400.jpg",
    "keywords": [
      "bourbon",
      "biscuit",
      "britannia",
      "chocolate"
    ]
  },
  {
    "id": "cat_lays_magic_masala",
    "slug": "lay-s-lay-s-india-s-magic-masala-chips-50-g",
    "name": "Lay's India's Magic Masala Chips",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Lay's",
    "unit": "50 g",
    "description": "Crispy potato chips in spicy Indian masala.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/149/198/1699/front_en.3.400.jpg",
    "keywords": [
      "chips",
      "lays",
      "magic masala"
    ]
  },
  {
    "id": "cat_lays_spanish_tomato",
    "slug": "lay-s-lay-s-spanish-tomato-tango-chips-50-g",
    "name": "Lay's Spanish Tomato Tango Chips",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Lay's",
    "unit": "50 g",
    "description": "Tangy tomato-seasoned crispy potato chips.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/149/100/1038/front_en.5.400.jpg",
    "keywords": [
      "chips",
      "lays",
      "tomato"
    ]
  },
  {
    "id": "cat_kurkure_masala",
    "slug": "kurkure-kurkure-masala-munch-82-g",
    "name": "Kurkure Masala Munch",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Kurkure",
    "unit": "82 g",
    "description": "Crunchy spiced corn puffs in classic masala flavour.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/149/136/1026/front_en.51.400.jpg",
    "keywords": [
      "kurkure",
      "masala munch",
      "snack"
    ]
  },
  {
    "id": "cat_haldiram_aloo_bhujia",
    "slug": "haldiram-s-haldiram-s-aloo-bhujia-200-g",
    "name": "Haldiram's Aloo Bhujia",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Haldiram's",
    "unit": "200 g",
    "description": "Crispy spiced potato and gram flour sev.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/406/321/8124/front_en.4.400.jpg",
    "keywords": [
      "aloo bhujia",
      "haldiram",
      "namkeen"
    ]
  },
  {
    "id": "cat_haldiram_moong_dal",
    "slug": "haldiram-s-haldiram-s-crispy-moong-dal-200-g",
    "name": "Haldiram's Crispy Moong Dal",
    "category": "Snacks & Biscuits",
    "subcategory": "Chips & Namkeen",
    "brand": "Haldiram's",
    "unit": "200 g",
    "description": "Golden salted fried moong dal namkeen.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/400/440/3732/front_en.8.400.jpg",
    "keywords": [
      "moong dal",
      "haldiram",
      "namkeen"
    ]
  },
  {
    "id": "cat_dairy_milk",
    "slug": "cadbury-cadbury-dairy-milk-chocolate-52-g",
    "name": "Cadbury Dairy Milk Chocolate",
    "category": "Snacks & Biscuits",
    "subcategory": "Chocolates & Candies",
    "brand": "Cadbury",
    "unit": "52 g",
    "description": "Classic smooth creamy milk chocolate bar.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/762/220/110/2197/front_en.10.400.jpg",
    "keywords": [
      "chocolate",
      "cadbury",
      "dairy milk"
    ]
  },
  {
    "id": "cat_perk",
    "slug": "cadbury-cadbury-perk-wafer-chocolate-28-g",
    "name": "Cadbury Perk Wafer Chocolate",
    "category": "Snacks & Biscuits",
    "subcategory": "Chocolates & Candies",
    "brand": "Cadbury",
    "unit": "28 g",
    "description": "Light crunchy wafer coated with Dairy Milk chocolate.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/762/220/233/6058/front_en.4.400.jpg",
    "keywords": [
      "perk",
      "cadbury",
      "chocolate",
      "wafer"
    ]
  },
  {
    "id": "cat_kissan_ketchup",
    "slug": "kissan-kissan-fresh-tomato-ketchup-500-g",
    "name": "Kissan Fresh Tomato Ketchup",
    "category": "Instant Foods & Sauces",
    "subcategory": "Sauces & Condiments",
    "brand": "Kissan",
    "unit": "500 g",
    "description": "Rich tangy ketchup made with fresh tomatoes.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/103/069/9085/front_en.22.400.jpg",
    "keywords": [
      "ketchup",
      "kissan",
      "tomato sauce"
    ]
  },
  {
    "id": "cat_maggi_ketchup",
    "slug": "maggi-maggi-rich-tomato-ketchup-500-g",
    "name": "Maggi Rich Tomato Ketchup",
    "category": "Instant Foods & Sauces",
    "subcategory": "Sauces & Condiments",
    "brand": "Maggi",
    "unit": "500 g",
    "description": "Thick tangy tomato sauce for snacks.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/105/890/3812/front_en.3.400.jpg",
    "keywords": [
      "ketchup",
      "maggi",
      "tomato sauce"
    ]
  },
  {
    "id": "cat_dabur_honey",
    "slug": "dabur-dabur-pure-honey-500-g",
    "name": "Dabur Pure Honey",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Dabur",
    "unit": "500 g",
    "description": "Pure natural honey for daily wellness.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/120/704/2935/front_en.3.400.jpg",
    "keywords": [
      "honey",
      "dabur",
      "shahad"
    ]
  },
  {
    "id": "cat_saffola_oats",
    "slug": "saffola-saffola-masala-oats-classic-500-g",
    "name": "Saffola Masala Oats Classic",
    "category": "Instant Foods & Sauces",
    "subcategory": "Breakfast & Spreads",
    "brand": "Saffola",
    "unit": "500 g",
    "description": "Savoury spiced wholegrain oats ready in 3 minutes.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/108/805/0562/front_en.3.400.jpg",
    "keywords": [
      "oats",
      "masala oats",
      "saffola"
    ]
  },
  {
    "id": "cat_pepsodent",
    "slug": "pepsodent-pepsodent-toothpaste-150-g",
    "name": "Pepsodent Toothpaste",
    "category": "Personal Care",
    "subcategory": "Oral Care",
    "brand": "Pepsodent",
    "unit": "150 g",
    "description": "Cavity protection toothpaste for fresh breath.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/731/157/064/1047/front_en.10.400.jpg",
    "keywords": [
      "toothpaste",
      "pepsodent",
      "oral care"
    ]
  },
  {
    "id": "cat_sensodyne",
    "slug": "sensodyne-sensodyne-fresh-mint-toothpaste-150-g",
    "name": "Sensodyne Fresh Mint Toothpaste",
    "category": "Personal Care",
    "subcategory": "Oral Care",
    "brand": "Sensodyne",
    "unit": "150 g",
    "description": "Daily sensitivity relief toothpaste.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/680/569/995/6027/front_en.3.400.jpg",
    "keywords": [
      "toothpaste",
      "sensodyne",
      "oral care"
    ]
  },
  {
    "id": "cat_lifebuoy_handwash",
    "slug": "lifebuoy-lifebuoy-total-10-handwash-185-ml",
    "name": "Lifebuoy Total 10 Handwash",
    "category": "Personal Care",
    "subcategory": "Handwash & Hygiene",
    "brand": "Lifebuoy",
    "unit": "185 ml",
    "description": "Protective germ-fighting liquid handwash.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/103/081/3252/front_en.3.400.jpg",
    "keywords": [
      "handwash",
      "lifebuoy",
      "hand wash"
    ]
  },
  {
    "id": "cat_himalaya_facewash",
    "slug": "himalaya-himalaya-purifying-neem-face-wash-150-ml",
    "name": "Himalaya Purifying Neem Face Wash",
    "category": "Personal Care",
    "subcategory": "Skin & Body Care",
    "brand": "Himalaya",
    "unit": "150 ml",
    "description": "Soap-free herbal neem & turmeric face wash.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/890/113/851/1784/front_en.27.400.jpg",
    "keywords": [
      "face wash",
      "himalaya",
      "neem",
      "skin care"
    ]
  },
  {
    "id": "cat_nivea_body_lotion",
    "slug": "nivea-nivea-nourishing-body-lotion-200-ml",
    "name": "Nivea Nourishing Body Lotion",
    "category": "Personal Care",
    "subcategory": "Skin & Body Care",
    "brand": "Nivea",
    "unit": "200 ml",
    "description": "Deep moisture almond oil body lotion.",
    "imageUrl": "https://images.openbeautyfacts.org/images/products/400/590/036/9581/front_ar.21.400.jpg",
    "keywords": [
      "body lotion",
      "nivea",
      "moisturiser"
    ]
  },
  {
    "id": "cat_parachute_coconut",
    "slug": "parachute-parachute-100-pure-coconut-oil-300-ml",
    "name": "Parachute 100% Pure Coconut Oil",
    "category": "Personal Care",
    "subcategory": "Hair Care",
    "brand": "Parachute",
    "unit": "300 ml",
    "description": "Pure unrefined coconut hair oil.",
    "imageUrl": "https://images.openfoodfacts.org/images/products/890/108/810/2872/front_en.5.400.jpg",
    "keywords": [
      "coconut oil",
      "parachute",
      "hair oil"
    ]
  },
  {
    "id": "cat_tide_detergent",
    "slug": "tide-tide-plus-detergent-bar-250-g",
    "name": "Tide Plus Detergent Bar",
    "category": "Home & Cleaning",
    "subcategory": "Laundry Care",
    "brand": "Tide",
    "unit": "250 g",
    "description": "Bright clean washing powder.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/498/717/609/9921/front_en.3.400.jpg",
    "keywords": [
      "detergent",
      "tide",
      "washing powder"
    ]
  },
  {
    "id": "cat_rin_bar",
    "slug": "rin-rin-liquid-detergent-500-ml",
    "name": "Rin Liquid Detergent",
    "category": "Home & Cleaning",
    "subcategory": "Laundry Care",
    "brand": "Rin",
    "unit": "500 ml",
    "description": "Bright whiteness laundry soap bar.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/103/077/0876/front_en.3.400.jpg",
    "keywords": [
      "rin",
      "detergent bar",
      "laundry soap"
    ]
  },
  {
    "id": "cat_odonil_block",
    "slug": "odonil-odonil-bathroom-air-freshener-50-g",
    "name": "Odonil Bathroom Air Freshener",
    "category": "Home & Cleaning",
    "subcategory": "Air Care",
    "brand": "Odonil",
    "unit": "50 g",
    "description": "Long-lasting jasmine fragrance block.",
    "imageUrl": "https://images.openproductsfacts.org/images/products/890/120/704/2447/front_en.3.400.jpg",
    "keywords": [
      "odonil",
      "air freshener",
      "freshener"
    ]
  },
  {
    "id": "cat_glue_stick",
    "slug": "fevistik-white-glue-stick-for-paper-craft-15-g",
    "name": "White Glue Stick for Paper & Craft",
    "category": "Household & Stationery",
    "subcategory": "Stationery",
    "brand": "Fevistik",
    "unit": "15 g",
    "description": "Clean mess-free glue stick for school and office.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Elmer%27s_Office_Glue_Stick.JPG/960px-Elmer%27s_Office_Glue_Stick.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "glue",
      "glue stick",
      "fevistik",
      "stationery"
    ]
  },
  {
    "id": "cat_sticky_notes",
    "slug": "post-it-yellow-sticky-notes-pad-100-sheets",
    "name": "Yellow Sticky Notes Pad",
    "category": "Household & Stationery",
    "subcategory": "Stationery",
    "brand": "Post-it",
    "unit": "100 sheets",
    "description": "Self-stick note pad for reminders and study.",
    "imageUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Sticky_Note_colors.jpg/960px-Sticky_Note_colors.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "keywords": [
      "sticky notes",
      "post it",
      "stationery",
      "notes"
    ]
  },
  {
    "id": "cat_pencils_pack",
    "slug": "apsara-wooden-hb-graphite-pencils-pack-10-pcs",
    "name": "Wooden HB Graphite Pencils Pack",
    "category": "Household & Stationery",
    "subcategory": "Stationery",
    "brand": "Apsara",
    "unit": "10 pcs",
    "description": "Smooth dark-lead graphite pencils for writing and drawing.",
    "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/0/08/Pencils_hb.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "keywords": [
      "pencil",
      "pencils",
      "apsara",
      "stationery"
    ]
  }
];
