import os
import tempfile
from PIL import Image
import pytesseract
import PyPDF2
from typing import Dict, Optional
import uuid

class FileProcessor:
    def __init__(self):
        self.temp_dir = tempfile.gettempdir()
        self.allowed_extensions = {'.pdf', '.png', '.jpg', '.jpeg', '.txt'}
        self.max_file_size = 10 * 1024 * 1024  # 10MB
        
    def is_allowed_file(self, filename: str) -> bool:
        """Check if file extension is allowed"""
        return any(filename.lower().endswith(ext) for ext in self.allowed_extensions)
    
    def is_valid_file_size(self, file_size: int) -> bool:
        """Check if file size is within limits"""
        return file_size <= self.max_file_size
    
    def save_uploaded_file(self, file, filename: str) -> str:
        """Save uploaded file to temporary directory"""
        # Generate unique filename
        file_ext = os.path.splitext(filename)[1].lower()
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        file_path = os.path.join(self.temp_dir, unique_filename)
        
        # Save file
        file.save(file_path)
        return file_path
    
    def extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text from PDF file"""
        try:
            with open(file_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                text = ""
                
                for page_num in range(len(pdf_reader.pages)):
                    page = pdf_reader.pages[page_num]
                    text += page.extract_text() + "\n"
                
                return text.strip()
        except Exception as e:
            raise Exception(f"Error extracting text from PDF: {str(e)}")
    
    def extract_text_from_image(self, file_path: str, use_ocr: bool = True) -> str:
        """Extract text from image file using OCR"""
        if not use_ocr:
            return ""
            
        try:
            # Open image
            image = Image.open(file_path)
            
            # Convert to RGB if necessary
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            # Extract text using OCR
            text = pytesseract.image_to_string(image)
            return text.strip()
        except Exception as e:
            raise Exception(f"Error extracting text from image: {str(e)}")
    
    def extract_text_from_txt(self, file_path: str) -> str:
        """Extract text from text file"""
        try:
            with open(file_path, 'r', encoding='utf-8') as file:
                return file.read().strip()
        except Exception as e:
            raise Exception(f"Error reading text file: {str(e)}")
    
    def process_file(self, file_path: str, filename: str, use_ocr: bool = True) -> Dict:
        """
        Process uploaded file and extract text content
        """
        try:
            # Get file extension
            file_ext = os.path.splitext(filename)[1].lower()
            
            # Extract text based on file type
            if file_ext == '.pdf':
                text = self.extract_text_from_pdf(file_path)
            elif file_ext in ['.png', '.jpg', '.jpeg']:
                text = self.extract_text_from_image(file_path, use_ocr)
            elif file_ext == '.txt':
                text = self.extract_text_from_txt(file_path)
            else:
                raise Exception(f"Unsupported file type: {file_ext}")
            
            return {
                "success": True,
                "text": text,
                "file_type": file_ext,
                "file_name": filename
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "file_type": file_ext if 'file_ext' in locals() else 'unknown',
                "file_name": filename
            }
        finally:
            # Clean up temporary file
            try:
                if os.path.exists(file_path):
                    os.remove(file_path)
            except:
                pass  # Ignore cleanup errors
    
    def validate_file(self, filename: str, file_size: int) -> Dict:
        """
        Validate uploaded file before processing
        """
        if not filename:
            return {"valid": False, "error": "No filename provided"}
        
        if not self.is_allowed_file(filename):
            return {
                "valid": False, 
                "error": f"File type not allowed. Allowed types: {', '.join(self.allowed_extensions)}"
            }
        
        if not self.is_valid_file_size(file_size):
            return {
                "valid": False,
                "error": f"File too large. Maximum size: {self.max_file_size // (1024*1024)}MB"
            }
        
        return {"valid": True}
