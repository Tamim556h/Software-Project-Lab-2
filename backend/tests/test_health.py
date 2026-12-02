from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.main import app

client = TestClient(app)


def test_root_confirms_condux_api_is_running():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {"message": "Condux FastAPI is running"}


@patch("app.main.engine.connect")
def test_health_reports_connected_services(mock_connect):
    mock_connect.return_value.__enter__.return_value = MagicMock()

    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {
        "backend": "connected",
        "database": "connected",
        "status": "healthy",
    }


@patch("app.main.engine.connect")
def test_health_reports_database_connection_failure(mock_connect):
    mock_connect.side_effect = OperationalError("SELECT 1", {}, Exception())

    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {
        "backend": "connected",
        "database": "disconnected",
        "status": "unhealthy",
    }


@patch("app.main.engine.connect")
def test_db_test_returns_select_result(mock_connect):
    connection = MagicMock()
    connection.execute.return_value.scalar_one.return_value = 1
    mock_connect.return_value.__enter__.return_value = connection

    response = client.get("/api/v1/db-test")

    assert response.status_code == 200
    assert response.json() == {"result": 1}


@patch("app.main.engine.connect")
def test_db_test_returns_service_unavailable_on_connection_failure(mock_connect):
    mock_connect.side_effect = OperationalError("SELECT 1", {}, Exception())

    response = client.get("/api/v1/db-test")

    assert response.status_code == 503
    assert response.json() == {"detail": "Database connection failed"}
