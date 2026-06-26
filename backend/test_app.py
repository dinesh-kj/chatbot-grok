import unittest
import os
import sys

# Add backend directory to path so we can import app modules
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

from app.database import init_db, get_db_connection, get_settings
from app.routes.rag import chunk_text, cosine_similarity

class ChatbotBackendTest(unittest.TestCase):
    def setUp(self):
        init_db()
        
    def test_database_init(self):
        # Verify db file was created in backend root
        db_file = os.path.join(backend_dir, "chatbot.db")
        self.assertTrue(os.path.exists(db_file), "Database file chatbot.db should exist")
        
    def test_settings_seed(self):
        settings = get_settings()
        self.assertIn("model", settings, "Settings should contain model key")
        self.assertIn("temperature", settings, "Settings should contain temperature key")
        self.assertIn("theme", settings, "Settings should contain theme key")
        self.assertEqual(settings["theme"], "dark", "Default theme should be 'dark'")
        
    def test_rag_chunking(self):
        sample_text = "This is a simple sample text word " * 100
        chunks = chunk_text(sample_text, chunk_size=100, overlap=20)
        self.assertTrue(len(chunks) > 1, "RAG text chunker should split text when it exceeds limit")
        
    def test_cosine_similarity(self):
        v1 = [1.0, 0.0, 0.0]
        v2 = [1.0, 0.0, 0.0]
        v3 = [0.0, 1.0, 0.0]
        v4 = [-1.0, 0.0, 0.0]
        
        self.assertAlmostEqual(cosine_similarity(v1, v2), 1.0, places=5, msg="Identical vectors should yield 1.0")
        self.assertAlmostEqual(cosine_similarity(v1, v3), 0.0, places=5, msg="Orthogonal vectors should yield 0.0")
        self.assertAlmostEqual(cosine_similarity(v1, v4), -1.0, places=5, msg="Opposite vectors should yield -1.0")

if __name__ == "__main__":
    unittest.main()
