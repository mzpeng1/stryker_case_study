from flask import Flask, jsonify, request
from flask_cors import CORS
import sqlite3
import os
import uuid
from datetime import datetime
from werkzeug.utils import secure_filename
from openai_service import OpenAIService
from file_processor import FileProcessor
from dotenv import load_dotenv

# Load environment variables from config.env
load_dotenv('config.env')

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# Database configuration
DATABASE = 'sales_database.db'

# Initialize services
openai_service = OpenAIService()
file_processor = FileProcessor()

# In-memory storage for parsed invoices (in production, use Redis or database)
parsed_invoices = {}

def get_db_connection():
    """Get database connection"""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def find_or_create_product(conn, product_name, unit_price):
    """Find existing product by name or create new one"""
    # First, try to find exact match
    cursor = conn.execute(
        "SELECT ProductID FROM Product WHERE Name = ?",
        (product_name,)
    )
    product_row = cursor.fetchone()
    
    if product_row:
        return product_row['ProductID']
    
    # Try fuzzy match
    cursor = conn.execute(
        "SELECT ProductID FROM Product WHERE Name LIKE ?",
        (f"%{product_name}%",)
    )
    product_row = cursor.fetchone()
    
    if product_row:
        return product_row['ProductID']
    
    # Create new product
    # Get next ProductID
    cursor = conn.execute("SELECT MAX(ProductID) as max_id FROM Product")
    max_id = cursor.fetchone()['max_id'] or 0
    new_product_id = max_id + 1
    
    # Get default category and subcategory (first available)
    cursor = conn.execute("SELECT ProductCategoryID FROM ProductCategory LIMIT 1")
    category_row = cursor.fetchone()
    category_id = category_row['ProductCategoryID'] if category_row else 1
    
    cursor = conn.execute("SELECT ProductSubcategoryID FROM ProductSubCategory WHERE ProductCategoryID = ? LIMIT 1", (category_id,))
    subcategory_row = cursor.fetchone()
    subcategory_id = subcategory_row['ProductSubcategoryID'] if subcategory_row else 1
    
    # Insert new product
    conn.execute("""
        INSERT INTO Product 
        (ProductID, Name, ProductNumber, MakeFlag, FinishedGoodsFlag, 
         Color, StandardCost, ListPrice, Size, ProductLine, Class, Style, ProductSubcategoryID)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        new_product_id,
        product_name,
        f"PROD-{new_product_id:06d}",  # Generate product number
        'TRUE',  # MakeFlag
        'TRUE',  # FinishedGoodsFlag
        'Multi',  # Color
        unit_price * 0.8,  # StandardCost (80% of list price)
        unit_price,  # ListPrice
        'Standard',  # Size
        'S',  # ProductLine
        'H',  # Class
        'U',  # Style
        subcategory_id
    ))
    
    return new_product_id

def find_or_create_customer(conn, account_number, territory_name=None):
    """Find existing customer by account number or create new one"""
    # First, try to find existing customer
    cursor = conn.execute(
        "SELECT CustomerID FROM Customers WHERE AccountNumber = ?",
        (account_number,)
    )
    customer_row = cursor.fetchone()
    
    if customer_row:
        return customer_row['CustomerID']
    
    # Create new customer
    # Get next CustomerID
    cursor = conn.execute("SELECT MAX(CustomerID) as max_id FROM Customers")
    max_id = cursor.fetchone()['max_id'] or 0
    new_customer_id = max_id + 1
    
    # Get or create territory
    territory_id = find_or_create_territory(conn, territory_name or "North America")
    
    # Create new customer record
    conn.execute("""
        INSERT INTO Customers (CustomerID, PersonID, StoreID, TerritoryID, AccountNumber)
        VALUES (?, ?, ?, ?, ?)
    """, (new_customer_id, None, None, territory_id, account_number))
    
    return new_customer_id

def find_or_create_territory(conn, territory_name):
    """Find existing territory by name or create new one"""
    # First, try to find existing territory
    cursor = conn.execute(
        "SELECT TerritoryID FROM SalesTerritory WHERE Name = ?",
        (territory_name,)
    )
    territory_row = cursor.fetchone()
    
    if territory_row:
        return territory_row['TerritoryID']
    
    # Create new territory
    # Get next TerritoryID
    cursor = conn.execute("SELECT MAX(TerritoryID) as max_id FROM SalesTerritory")
    max_id = cursor.fetchone()['max_id'] or 0
    new_territory_id = max_id + 1
    
    # Insert new territory
    conn.execute("""
        INSERT INTO SalesTerritory (TerritoryID, Name, CountryRegionCode, "Group")
        VALUES (?, ?, ?, ?)
    """, (new_territory_id, territory_name, "US", "North America"))
    
    return new_territory_id

# Invoice Processing API Endpoints

@app.route('/api/sales/recent-orders', methods=['GET'])
def get_recent_orders():
    """Get recent sales orders with pagination and sorting"""
    limit = request.args.get('limit', 20, type=int)
    offset = request.args.get('offset', 0, type=int)
    page = request.args.get('page', 1, type=int)
    sort_by = request.args.get('sort_by', 'OrderDate', type=str)
    sort_order = request.args.get('sort_order', 'DESC', type=str)
    
    # If page is provided, calculate offset
    if page > 1:
        offset = (page - 1) * limit
    
    # Validate sort parameters
    valid_sort_fields = ['OrderDate', 'TotalDue', 'SalesOrderNumber', 'AccountNumber', 'territory_name']
    if sort_by not in valid_sort_fields:
        sort_by = 'OrderDate'
    
    if sort_order.upper() not in ['ASC', 'DESC']:
        sort_order = 'DESC'
    
    conn = get_db_connection()
    
    # Get total count for pagination info
    total_count = conn.execute("""
        SELECT COUNT(*) as count
        FROM SalesOrderHeader soh
    """).fetchone()['count']
    
    # Get all orders first (we'll sort in Python for date handling)
    all_orders = conn.execute("""
        SELECT 
            soh.SalesOrderID,
            soh.SalesOrderNumber,
            soh.OrderDate,
            soh.TotalDue,
            c.AccountNumber,
            st.Name as territory_name
        FROM SalesOrderHeader soh
        LEFT JOIN Customers c ON soh.CustomerID = c.CustomerID
        LEFT JOIN SalesTerritory st ON soh.TerritoryID = st.TerritoryID
    """).fetchall()
    
    # Convert to list of dictionaries for easier manipulation
    orders_list = [dict(row) for row in all_orders]
    
    # Sort the orders based on the sort parameters
    if sort_by == 'OrderDate':
        def parse_date(date_str):
            """Parse various date formats to datetime for sorting"""
            try:
                # Handle YYYY-MM-DD format
                if '-' in date_str and len(date_str) == 10:
                    parts = date_str.split('-')
                    if len(parts) == 3:
                        year, month, day = parts
                        return (int(year), int(month), int(day))
                
                # Handle M/D/YY or MM/DD/YY format
                elif '/' in date_str:
                    parts = date_str.split('/')
                    if len(parts) == 3:
                        month, day, year = parts
                        # Convert 2-digit year to 4-digit (assuming 2000s)
                        year = int('20' + year) if len(year) == 2 else int(year)
                        return (year, int(month), int(day))
                
                return (0, 0, 0)  # Invalid date
            except:
                return (0, 0, 0)  # Invalid date
        
        orders_list.sort(key=lambda x: parse_date(x['OrderDate']), reverse=(sort_order == 'DESC'))
    else:
        # For other fields, use simple sorting
        reverse = sort_order == 'DESC'
        orders_list.sort(key=lambda x: x.get(sort_by, ''), reverse=reverse)
    
    # Apply pagination
    start_idx = offset
    end_idx = offset + limit
    orders = orders_list[start_idx:end_idx]
    
    conn.close()
    
    # Calculate pagination info
    total_pages = (total_count + limit - 1) // limit
    current_page = page if page > 0 else (offset // limit) + 1
    
    return jsonify({
        "data": orders,
        "pagination": {
            "current_page": current_page,
            "total_pages": total_pages,
            "total_count": total_count,
            "limit": limit,
            "offset": offset,
            "has_next": current_page < total_pages,
            "has_previous": current_page > 1
        },
        "filters": {
            "sort_by": sort_by,
            "sort_order": sort_order
        }
    })


@app.route('/api/invoice/upload-and-parse', methods=['POST'])
def upload_and_parse_invoice():
    """Upload invoice file, extract text, and parse with AI in one call"""
    try:
        if 'file' not in request.files:
            return jsonify({"error": "No file provided"}), 400
        
        file = request.files['file']
        use_ocr = request.form.get('use_ocr', 'true').lower() == 'true'
        
        if file.filename == '':
            return jsonify({"error": "No file selected"}), 400
        
        # Validate file
        filename = secure_filename(file.filename)
        file_size = len(file.read())
        file.seek(0)  # Reset file pointer
        
        validation = file_processor.validate_file(filename, file_size)
        if not validation['valid']:
            return jsonify({"error": validation['error']}), 400
        
        # Save file temporarily
        file_path = file_processor.save_uploaded_file(file, filename)
        
        # Process file
        result = file_processor.process_file(file_path, filename, use_ocr)
        
        if not result['success']:
            return jsonify({"error": result['error']}), 400
        
        text = result['text']
        if not text.strip():
            return jsonify({"error": "No text content extracted from file"}), 400
        
        # Parse using OpenAI
        parsed_data = openai_service.parse_invoice(text)
        
        if "error" in parsed_data:
            return jsonify({"error": parsed_data['error']}), 400
        
        # Generate unique ID for this invoice
        invoice_id = str(uuid.uuid4())
        
        # Store the extracted text and parsed data
        parsed_invoices[invoice_id] = {
            'text': text,
            'file_name': result['file_name'],
            'file_type': result['file_type'],
            'use_ocr': use_ocr,
            'parsed_data': parsed_data,
            'uploaded_at': datetime.now().isoformat(),
            'parsed_at': datetime.now().isoformat()
        }
        
        return jsonify({
            "success": True,
            "invoice_id": invoice_id,
            "file_name": result['file_name'],
            "file_type": result['file_type'],
            "text_preview": text[:200] + "..." if len(text) > 200 else text,
            "parsed_data": parsed_data
        })
        
    except Exception as e:
        return jsonify({"error": f"Upload and parse failed: {str(e)}"}), 500

@app.route('/api/invoice/preview/<invoice_id>', methods=['GET'])
def get_invoice_preview(invoice_id):
    """Get parsed invoice data for preview"""
    try:
        # Check if this is a test invoice ID
        if invoice_id == 'test-invoice':
            return jsonify({
                "success": True,
                "invoice_data": {
                    "text": "MOCK INVOICE DATA\n\nSales Order: SO-TEST-001\nOrder Date: 2024-01-15\nAccount: CUST-123\nTerritory: North America\n\nProducts:\n- Widget A: 10 @ $25.00 = $250.00\n- Widget B: 5 @ $15.00 = $75.00\n\nSubtotal: $325.00\nTax: $26.00\nFreight: $10.00\nTotal Due: $361.00",
                    "file_name": "test_invoice.pdf",
                    "file_type": "pdf",
                    "use_ocr": False,
                    "uploaded_at": datetime.now().isoformat(),
                    "parsed_data": {
                        "sales_order_header": {
                            "SalesOrderNumber": "SO-TEST-001",
                            "OrderDate": "2024-01-15",
                            "TotalDue": 361.00,
                            "SubTotal": 325.00,
                            "TaxAmt": 26.00,
                            "Freight": 10.00,
                            "AccountNumber": "CUST-123",
                            "TerritoryName": "North America"
                        },
                        "sales_order_details": [
                            {
                                "ProductName": "Widget A",
                                "OrderQty": 10,
                                "UnitPrice": 25.00,
                                "LineTotal": 250.00
                            },
                            {
                                "ProductName": "Widget B",
                                "OrderQty": 5,
                                "UnitPrice": 15.00,
                                "LineTotal": 75.00
                            }
                        ]
                    },
                    "parsed_at": datetime.now().isoformat()
                }
            })
        
        if invoice_id not in parsed_invoices:
            return jsonify({"error": "Invoice not found"}), 404
        
        invoice_data = parsed_invoices[invoice_id]
        
        if 'parsed_data' not in invoice_data:
            return jsonify({"error": "Invoice not parsed yet"}), 400
        
        return jsonify({
            "success": True,
            "invoice_data": invoice_data
        })
        
    except Exception as e:
        return jsonify({"error": f"Failed to get preview: {str(e)}"}), 500

@app.route('/api/invoice/save', methods=['POST'])
def save_invoice():
    """Save parsed invoice to database"""
    try:
        data = request.get_json()
        invoice_id = data.get('invoice_id')
        invoice_data = data.get('invoice_data')
        
        # Allow direct saving for test invoices or if invoice_data is provided
        if not invoice_id:
            return jsonify({"error": "Invoice ID is required"}), 400
        
        # Check if it's a test invoice or if invoice_data is provided
        if invoice_id not in parsed_invoices and not invoice_data:
            return jsonify({"error": "Invoice not found"}), 404
        
        if not invoice_data:
            return jsonify({"error": "No invoice data provided"}), 400
        
        # Validate required fields
        header = invoice_data.get('sales_order_header', {})
        details = invoice_data.get('sales_order_details', [])
        
        if not header.get('SalesOrderNumber'):
            return jsonify({"error": "Sales order number is required"}), 400
        
        if not details:
            return jsonify({"error": "At least one line item is required"}), 400
        
        conn = get_db_connection()
        
        try:
            # Start transaction
            conn.execute('BEGIN TRANSACTION')
            
            # Find or create customer and territory
            account_number = header.get('AccountNumber', f"CUST-{int(datetime.now().timestamp())}")
            territory_name = header.get('TerritoryName')
            customer_id = find_or_create_customer(conn, account_number, territory_name)
            
            # Get territory ID from customer record
            cursor = conn.execute("SELECT TerritoryID FROM Customers WHERE CustomerID = ?", (customer_id,))
            territory_row = cursor.fetchone()
            territory_id = territory_row['TerritoryID'] if territory_row else 1
            
            # Insert SalesOrderHeader
            header_sql = """
                INSERT INTO SalesOrderHeader 
                (SalesOrderID, SalesOrderNumber, OrderDate, TotalDue, SubTotal, TaxAmt, Freight, 
                 CustomerID, TerritoryID, RevisionNumber, Status, OnlineOrderFlag, AccountNumber)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """
            
            # Generate new SalesOrderID
            cursor = conn.execute("SELECT MAX(SalesOrderID) as max_id FROM SalesOrderHeader")
            max_id = cursor.fetchone()['max_id'] or 0
            new_sales_order_id = max_id + 1
            
            conn.execute(header_sql, (
                new_sales_order_id,
                header['SalesOrderNumber'],
                header['OrderDate'],
                header['TotalDue'],
                header['SubTotal'],
                header['TaxAmt'],
                header['Freight'],
                customer_id,
                territory_id,
                1,  # RevisionNumber
                5,  # Status (completed)
                'FALSE',  # OnlineOrderFlag
                header.get('AccountNumber', '')
            ))
            
            # Insert SalesOrderDetail records
            detail_sql = """
                INSERT INTO SalesOrderDetail 
                (SalesOrderID, SalesOrderDetailID, OrderQty, ProductID, UnitPrice, LineTotal, SpecialOfferID)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """
            
            for i, detail in enumerate(details):
                # Find or create product
                product_id = find_or_create_product(conn, detail['ProductName'], detail['UnitPrice'])
                
                detail_id = new_sales_order_id * 1000 + i + 1  # Generate detail ID
                
                conn.execute(detail_sql, (
                    new_sales_order_id,
                    detail_id,
                    int(detail['OrderQty']),
                    product_id,
                    detail['UnitPrice'],
                    detail['LineTotal'],
                    1  # SpecialOfferID (default)
                ))
            
            # Commit transaction
            conn.commit()
            
            # Clean up temporary data (only if it was in parsed_invoices)
            if invoice_id in parsed_invoices:
                del parsed_invoices[invoice_id]
            
            return jsonify({
                "success": True,
                "sales_order_id": new_sales_order_id,
                "message": "Invoice saved successfully"
            })
            
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            conn.close()
            
    except Exception as e:
        return jsonify({"error": f"Failed to save invoice: {str(e)}"}), 500

@app.route('/api/invoice/detail/<int:sales_order_id>', methods=['GET'])
def get_invoice_detail(sales_order_id):
    """Get detailed invoice information including line items"""
    try:
        conn = get_db_connection()
        
        # Get header information
        header_cursor = conn.execute("""
            SELECT 
                soh.SalesOrderID,
                soh.SalesOrderNumber,
                soh.OrderDate,
                soh.TotalDue,
                soh.SubTotal,
                soh.TaxAmt,
                soh.Freight,
                soh.AccountNumber,
                st.Name as territory_name
            FROM SalesOrderHeader soh
            LEFT JOIN SalesTerritory st ON soh.TerritoryID = st.TerritoryID
            WHERE soh.SalesOrderID = ?
        """, (sales_order_id,))
        
        header = header_cursor.fetchone()
        if not header:
            return jsonify({"error": "Invoice not found"}), 404
        
        # Get line items
        items_cursor = conn.execute("""
            SELECT 
                sod.SalesOrderDetailID,
                p.Name as ProductName,
                sod.OrderQty,
                sod.UnitPrice,
                sod.LineTotal
            FROM SalesOrderDetail sod
            LEFT JOIN Product p ON sod.ProductID = p.ProductID
            WHERE sod.SalesOrderID = ?
            ORDER BY sod.SalesOrderDetailID
        """, (sales_order_id,))
        
        line_items = [dict(row) for row in items_cursor.fetchall()]
        
        conn.close()
        
        return jsonify({
            "success": True,
            "SalesOrderID": header['SalesOrderID'],
            "SalesOrderNumber": header['SalesOrderNumber'],
            "OrderDate": header['OrderDate'],
            "TotalDue": header['TotalDue'],
            "SubTotal": header['SubTotal'],
            "TaxAmt": header['TaxAmt'],
            "Freight": header['Freight'],
            "AccountNumber": header['AccountNumber'],
            "territory_name": header['territory_name'],
            "lineItems": line_items
        })
        
    except Exception as e:
        return jsonify({"error": f"Failed to get invoice detail: {str(e)}"}), 500

@app.route('/api/invoice/update/<int:sales_order_id>', methods=['PUT'])
def update_invoice(sales_order_id):
    """Update invoice information"""
    try:
        data = request.get_json()
        
        conn = get_db_connection()
        
        # Update header
        conn.execute("""
            UPDATE SalesOrderHeader 
            SET OrderDate = ?, AccountNumber = ?
            WHERE SalesOrderID = ?
        """, (data['OrderDate'], data['AccountNumber'], sales_order_id))
        
        # For simplicity, we'll just update the header
        # In a real app, you'd also handle line item updates
        
        conn.commit()
        conn.close()
        
        return jsonify({"success": True, "message": "Invoice updated successfully"})
        
    except Exception as e:
        return jsonify({"error": f"Failed to update invoice: {str(e)}"}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(debug=True, host='0.0.0.0', port=port)
