import openai
import json
import os
from typing import Dict, List, Optional

class OpenAIService:
    def __init__(self):
        # Initialize OpenAI client
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key or api_key == 'your_openai_api_key_here':
            self.client = None
            print("Warning: OPENAI_API_KEY not set. AI parsing will not work.")
        else:
            self.client = openai.OpenAI(api_key=api_key)
        
    def parse_invoice_text(self, text: str) -> Dict:
        """
        Parse invoice text using OpenAI to extract structured data
        matching SalesOrderHeader and SalesOrderDetail schemas
        """
        
        if not self.client:
            return {"error": "OpenAI API key not configured"}
        
        prompt = f"""
        You are an expert invoice parser with experience handling both clean text and OCR-extracted text from images. 
        Your task is to extract structured data from invoice text and return it as a valid JSON object.

        INVOICE TEXT TO PARSE:
        {text}

        REQUIRED JSON STRUCTURE:
        {{
            "sales_order_header": {{
                "SalesOrderNumber": "string (invoice/order number)",
                "OrderDate": "string (date in MM/DD/YY format)",
                "TotalDue": "number (total amount due)",
                "SubTotal": "number (subtotal before tax)",
                "TaxAmt": "number (tax amount)",
                "Freight": "number (shipping/freight cost)",
                "AccountNumber": "string (customer account number)",
                "TerritoryName": "string (sales territory)"
            }},
            "sales_order_details": [
                {{
                    "ProductName": "string (product name)",
                    "OrderQty": "integer (quantity ordered)",
                    "UnitPrice": "number (price per unit)",
                    "LineTotal": "number (quantity * unit price)"
                }}
            ]
        }}

        PARSING GUIDELINES:
        1. **OCR Error Correction**: This text may contain OCR errors. Correct obvious mistakes:
           - "S044844" should be "SO44844" (missing 'O' in invoice number)
           - "Tertitory" should be "Territory" (missing 'r')
           - Look for other similar OCR character substitutions (O→0, I→1, B→8, etc.)
        2. **Data Extraction**: Look for patterns like "Invoice Number:", "Date:", "Total Due:", "Subtotal:", etc.
        3. **Numeric Values**: Convert all monetary amounts to decimal numbers (e.g., 1234.56)
        4. **Quantities**: OrderQty should be integers (1, 2, 3, not 1.0, 2.0)
        5. **Dates**: Standardize to MM/DD/YY format
        6. **Missing Data**: Use null for missing strings, 0 for missing numbers
        7. **Line Items**: Extract each product line as a separate object in sales_order_details array
        8. **Context Clues**: Use surrounding text to help interpret unclear characters

        VALIDATION RULES:
        - SalesOrderNumber must be present (required field)
        - OrderDate must be present (required field)  
        - TotalDue must be present (required field)
        - At least one line item must be present in sales_order_details
        - Each line item must have ProductName, OrderQty, UnitPrice, and LineTotal

        IMPORTANT: Return ONLY the JSON object. No explanations, no markdown, no additional text.
        If the invoice cannot be parsed due to insufficient information, return: {{"error": "Unable to parse invoice"}}
        """

        try:
            response = self.client.chat.completions.create(
                model="gpt-4",
                messages=[
                    {"role": "system", "content": "You are an expert invoice parser. Extract structured data from invoice text and return valid JSON."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.1,
                max_tokens=2000
            )
            
            # Extract JSON from response
            content = response.choices[0].message.content.strip()
            
            # Try to parse as JSON
            try:
                parsed_data = json.loads(content)
                return parsed_data
            except json.JSONDecodeError:
                # If JSON parsing fails, try to extract JSON from the response
                start_idx = content.find('{')
                end_idx = content.rfind('}') + 1
                if start_idx != -1 and end_idx != 0:
                    json_str = content[start_idx:end_idx]
                    parsed_data = json.loads(json_str)
                    return parsed_data
                else:
                    return {"error": "Invalid JSON response from OpenAI"}
                    
        except Exception as e:
            return {"error": f"OpenAI API error: {str(e)}"}
    
    def validate_parsed_data(self, data: Dict) -> Dict:
        """
        Validate and clean the parsed invoice data
        """
        if "error" in data:
            return data
            
        # Validate required fields
        required_header_fields = ["SalesOrderNumber", "OrderDate", "TotalDue"]
        required_detail_fields = ["ProductName", "OrderQty", "UnitPrice", "LineTotal"]
        
        if "sales_order_header" not in data:
            return {"error": "Missing sales_order_header"}
            
        if "sales_order_details" not in data:
            return {"error": "Missing sales_order_details"}
            
        header = data["sales_order_header"]
        details = data["sales_order_details"]
        
        # Check required header fields
        for field in required_header_fields:
            if field not in header or header[field] is None:
                return {"error": f"Missing required header field: {field}"}
        
        # Check required detail fields
        if not isinstance(details, list) or len(details) == 0:
            return {"error": "No line items found"}
            
        for i, detail in enumerate(details):
            for field in required_detail_fields:
                if field not in detail or detail[field] is None:
                    return {"error": f"Missing required detail field {field} in item {i+1}"}
        
        # Clean and validate numeric fields
        try:
            # Clean header numeric fields
            for field in ["TotalDue", "SubTotal", "TaxAmt", "Freight"]:
                if field in header and header[field] is not None:
                    header[field] = float(header[field])
                else:
                    header[field] = 0.0
            
            # Clean detail numeric fields
            for detail in details:
                for field in ["OrderQty", "UnitPrice", "LineTotal"]:
                    if field in detail and detail[field] is not None:
                        if field == "OrderQty":
                            detail[field] = int(float(detail[field]))  # Convert to integer
                        else:
                            detail[field] = float(detail[field])
                    else:
                        if field == "OrderQty":
                            detail[field] = 0
                        else:
                            detail[field] = 0.0
                        
        except (ValueError, TypeError) as e:
            return {"error": f"Invalid numeric data: {str(e)}"}
        
        return data
    
    def parse_invoice(self, text: str) -> Dict:
        """
        Main method to parse invoice text and return validated data
        """
        # Parse the text
        parsed_data = self.parse_invoice_text(text)
        
        # Validate the parsed data
        validated_data = self.validate_parsed_data(parsed_data)
        
        return validated_data
