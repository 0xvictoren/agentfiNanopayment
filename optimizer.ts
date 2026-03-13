// ... imports + client setup same as above

const providers = [
  { name: "Cheap", url: "http://localhost:3000/weather", basePrice: 0.0003 },
  { name: "Fast",  url: "http://localhost:3001/weather", basePrice: 0.0008 }, // imagine second seller
  { name: "Premium", url: "http://localhost:3002/weather", basePrice: 0.002 },
];

async function optimizeWeather(city: string) {
  await ensureDeposit(); // helper function from earlier

  let bestProvider = null;
  let lowestPrice = Infinity;

  for (const p of providers) {
    try {
      const support = await client.supports(p.url);
      if (support.supported) {
        const price = Number(support.requirements.price?.amount || p.basePrice);
        console.log(`${p.name}: $${price.toFixed(6)}`);
        if (price < lowestPrice) {
          lowestPrice = price;
          bestProvider = p;
        }
      }
    } catch (e) {
      console.log(`${p.name} not available`);
    }
  }

  if (!bestProvider) throw new Error("No payable providers");

  console.log(`→ Choosing ${bestProvider.name} at $${lowestPrice.toFixed(6)}`);

  const response = await client.pay(bestProvider.url);
  console.log("Result:", response.data);

  // TODO: log to file → weekly savings report
}

optimizeWeather("Amsterdam").catch(console.error);