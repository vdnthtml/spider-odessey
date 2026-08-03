from scripts.credential_scan import scan_bytes
from scripts.verify_quarantine import scan_python_source, scan_workflow_or_shell


def test_credential_scanner_detects_x_oauth_github_and_private_key_formats():
    x_secret = b"TWITTER_" + b"BEARER_TOKEN=" + b"A" * 80
    oauth_secret = b"oauth_" + b"token=" + b"b" * 32
    oauth_header = b"Author" + b"ization: Bearer " + b"d" * 40
    github_secret = b"github" + b"_pat_" + b"C" * 50
    private_key = b"-----BEGIN " + b"OPENSSH PRIVATE KEY-----"

    assert "x_twitter_oauth_assignment" in scan_bytes(x_secret)
    assert "oauth_assignment" in scan_bytes(oauth_secret)
    assert "oauth_authorization_header" in scan_bytes(oauth_header)
    assert "github_fine_grained_token" in scan_bytes(github_secret)
    assert "private_key" in scan_bytes(private_key)


def test_quarantine_scanner_detects_dynamic_import_and_subprocess_escape():
    dynamic_target = "Auto" + "mataX-main.module"
    dynamic_source = "import importlib\nimportlib.import_module(" + repr(dynamic_target) + ")\n"
    subprocess_source = (
        "import subprocess\nsubprocess.run(['python', "
        + repr("AutomataX-main/run.py")
        + "])\n"
    )
    assert any(
        "dynamic imports are prohibited" in row
        for row in scan_python_source(dynamic_source, "dynamic.py")
    )
    assert any(
        "quarantined subprocess" in row
        for row in scan_python_source(subprocess_source, "process.py")
    )


def test_quarantine_scanner_detects_shell_listener_and_ci_paths():
    assert any(
        "shell execution" in row
        for row in scan_python_source("import os\nos.system('safe-looking')\n", "shell.py")
    )
    assert any(
        "listener creation" in row
        for row in scan_python_source("server.listen()\n", "listener.py")
    )
    workflow_target = "Auto" + "mataX-main/run.py"
    workflow = "steps:\n  - run: python " + workflow_target + "\n"
    assert scan_workflow_or_shell(workflow, "ci.yml")
