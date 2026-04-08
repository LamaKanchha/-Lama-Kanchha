import { GoogleGenAI } from "@google/genai";
import { Ingredient, Product, ProductionLog, WasteLog } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function getInventoryInsights(
  ingredients: Ingredient[],
  products: Product[],
  logs: ProductionLog[],
  wasteLogs: WasteLog[]
) {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    You are an expert kitchen manager and supply chain analyst. 
    Analyze the following kitchen data and provide:
    1. A projection of which ingredients will run out soon based on recent production logs and lead times.
    2. Recommended order quantities for raw materials, considering current stock and demand.
    3. Waste analysis to identify spoilage patterns and financial impact.
    4. Demand forecasting for products based on production frequency.
    5. Yield Efficiency Analysis: Compare expected vs actual yield to identify production issues.
    6. Labor Cost Analysis: Evaluate production efficiency based on prep times and labor rates.
    
    Data:
    Ingredients: ${JSON.stringify(ingredients.map(i => ({ name: i.name, stock: i.currentStock, min: i.minStock, unit: i.unit, leadTime: i.leadTime })))}
    Products (Recipes): ${JSON.stringify(products.map(p => ({ name: p.name, recipe: p.recipe, prepTime: p.prepTime, laborRate: p.laborRate, expectedYield: p.expectedYield })))}
    Recent Production Logs: ${JSON.stringify(logs.slice(0, 30).map(l => ({ name: l.productName, qty: l.quantity, date: l.timestamp, actualYield: l.actualYield, expectedYield: l.expectedYield, laborCost: l.laborCost })))}
    Waste Logs: ${JSON.stringify(wasteLogs.slice(0, 20).map(w => ({ name: w.ingredientName, qty: w.quantity, reason: w.reason })))}
    
    Format your response as a concise JSON object with:
    {
      "projections": [{"ingredientName": string, "daysRemaining": number, "reason": string}],
      "recommendations": [{"ingredientName": string, "quantity": number, "priority": "high" | "medium" | "low"}],
      "wasteAnalysis": [{"ingredientName": string, "trend": string, "suggestion": string}],
      "demandForecast": [{"productName": string, "expectedDemand": string, "action": string}],
      "yieldInsights": [{"productName": string, "efficiency": string, "suggestion": string}],
      "laborInsights": [{"productName": string, "costTrend": string, "optimization": string}],
      "trends": [string]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });
    
    const text = response.text || "{}";
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Insights Error:", error);
    return null;
  }
}
