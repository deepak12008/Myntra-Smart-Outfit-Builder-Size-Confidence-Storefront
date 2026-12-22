export type ProductCategory = "Top" | "Bottom" | "Footwear" | "Accessory";
export type Occasion = "Casual" | "Ethnic" | "Party" | "Office";

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  occasion: Occasion;
  price: number;
  sizes: string[];
  sizeAdjustment?: -1 | 0 | 1;
  color: string;
  image: string;
};

export const products: Product[] = [
  { id: "top-01", name: "Linen Blend Oversized Shirt", brand: "Roadster", category: "Top", occasion: "Casual", price: 1299, sizes: ["S", "M", "L", "XL"], color: "Sage", image: "photo-1596755094514-f87e34085b2c" },
  { id: "top-02", name: "Yellow Embroidered Kurta", brand: "Anouk", category: "Top", occasion: "Ethnic", price: 1799, sizes: ["S", "M", "L"], color: "Yellow", image: "https://images.pexels.com/photos/8771006/pexels-photo-8771006.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { id: "top-03", name: "Satin Cowl Neck Top", brand: "H&M", category: "Top", occasion: "Party", price: 1599, sizes: ["S", "M", "L", "XL"], color: "Burgundy", image: "photo-1551163943-3f6a855d1153" },
  { id: "top-04", name: "Tailored Poplin Shirt", brand: "Marks & Spencer", category: "Top", occasion: "Office", price: 2299, sizes: ["M", "L", "XL"], color: "Blue", image: "photo-1598033129183-c4f50c736f10" },
  { id: "top-05", name: "Printed Cotton Men's Kurta", brand: "Manyavar", category: "Top", occasion: "Ethnic", price: 2299, sizes: ["M", "L", "XL"], color: "Mustard", image: "https://images.pexels.com/photos/8489652/pexels-photo-8489652.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { id: "bottom-01", name: "Straight Fit High-Rise Jeans", brand: "Levi's", category: "Bottom", occasion: "Casual", price: 2499, sizes: ["S", "M", "L", "XL"], color: "Indigo", image: "photo-1541099649105-f69ad21f3246" },
  { id: "bottom-02", name: "Printed Wide-Leg Trousers", brand: "Tokyo Talkies", category: "Bottom", occasion: "Party", price: 1399, sizes: ["S", "M", "L"], color: "Black", image: "https://images.pexels.com/photos/39457561/pexels-photo-39457561.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { id: "bottom-03", name: "Classic Tapered Chinos", brand: "Arrow", category: "Bottom", occasion: "Office", price: 1899, sizes: ["M", "L", "XL"], color: "Stone", image: "photo-1473966968600-fa801b869a1a" },
  { id: "bottom-04", name: "Embroidered A-Line Skirt", brand: "Biba", category: "Bottom", occasion: "Ethnic", price: 2199, sizes: ["S", "M", "L", "XL"], color: "Rose", image: "photo-1583496661160-fb5886a0aaaa" },
  { id: "bottom-05", name: "Wide-Leg Denim Jeans", brand: "Levi's", category: "Bottom", occasion: "Casual", price: 2199, sizes: ["S", "M", "L", "XL"], color: "Blue", image: "https://images.pexels.com/photos/19995459/pexels-photo-19995459.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { id: "footwear-01", name: "Retro Court Sneakers", brand: "Puma", category: "Footwear", occasion: "Casual", price: 2999, sizes: ["S", "M", "L", "XL"], color: "White", image: "photo-1542291026-7eec264c27ff" },
  { id: "footwear-02", name: "Block Heel Mules", brand: "Truffle Collection", category: "Footwear", occasion: "Party", price: 1999, sizes: ["S", "M", "L"], color: "Black", image: "photo-1543163521-1bf539c55dd2" },
  { id: "footwear-03", name: "Leather Loafers", brand: "Hidesign", category: "Footwear", occasion: "Office", price: 3499, sizes: ["M", "L", "XL"], color: "Tan", image: "photo-1533867617858-e7b97e060509" },
  { id: "footwear-04", name: "Embellished Juttis", brand: "Mochi", category: "Footwear", occasion: "Ethnic", price: 1499, sizes: ["S", "M", "L", "XL"], color: "Gold", image: "photo-1519741497674-611481863552" },
  { id: "accessory-01", name: "Minimal Gold-Tone Hoops", brand: "Accessorize", category: "Accessory", occasion: "Party", price: 799, sizes: ["S", "M", "L", "XL"], color: "Gold", image: "photo-1535632066927-ab7c9ab60908" },
  { id: "accessory-02", name: "Structured Everyday Tote", brand: "Lavie", category: "Accessory", occasion: "Office", price: 1599, sizes: ["S", "M", "L", "XL"], color: "Brown", image: "photo-1548036328-c9fa89d128fa" },
  { id: "accessory-03", name: "Festive Gold Jewellery Set", brand: "Accessorize", category: "Accessory", occasion: "Ethnic", price: 2299, sizes: ["S", "M", "L", "XL"], color: "Gold", image: "https://images.pexels.com/photos/29038003/pexels-photo-29038003.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { id: "accessory-04", name: "Antique Gold Jhumka Earrings", brand: "Accessorize", category: "Accessory", occasion: "Ethnic", price: 999, sizes: ["S", "M", "L", "XL"], color: "Gold", image: "https://images.pexels.com/photos/37601639/pexels-photo-37601639.jpeg?auto=compress&cs=tinysrgb&w=800" },
];
