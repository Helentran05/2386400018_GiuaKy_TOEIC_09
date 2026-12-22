
import pyodbc

CONNECTION_STRING = (
    r"DRIVER={ODBC Driver 18 for SQL Server};"
    r"SERVER=localhost\S1;"
    r"DATABASE=TOEIC_2386400018;"
    r"Trusted_Connection=yes;"
    r"Encrypt=yes;"
    r"TrustServerCertificate=yes;"
)


def get_connection():
    return pyodbc.connect(
        CONNECTION_STRING,
        timeout=5
    )
