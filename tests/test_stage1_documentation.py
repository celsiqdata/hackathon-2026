from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
README = (ROOT / "README.md").read_text(encoding="utf-8")
ARCHITECTURE = (ROOT / "docs" / "architecture.md").read_text(encoding="utf-8")
API_CONTRACT = (ROOT / "docs" / "api-contract.md").read_text(encoding="utf-8")
STAGE_PLAN = (ROOT / "docs" / "stage-1-plan.md").read_text(encoding="utf-8")


class Stage1DocumentationTests(unittest.TestCase):
    def test_required_stack_is_recorded(self):
        for value in ("React Native", "Expo", "TypeScript", "Python", "FastAPI", "PostgreSQL"):
            self.assertIn(value, README)

    def test_team_responsibilities_are_recorded(self):
        for value in ("Thapelo", "Boitumelo", "Sonwabiso"):
            self.assertIn(value, README)

    def test_all_eight_stages_are_recorded(self):
        for stage in range(1, 9):
            self.assertRegex(README, rf"Stage {stage}:")

    def test_power_button_constraint_is_recorded(self):
        text = README.lower()
        self.assertIn("cannot normally intercept", text)
        self.assertIn("android", text)
        self.assertIn("ios", text)

    def test_safe_test_data_rule_is_recorded(self):
        text = README.lower()
        self.assertIn("synthetic data", text)
        self.assertIn("real emergency recipients", text)

    def test_architecture_boundaries_are_documented(self):
        for value in ("React Native / Expo Client", "FastAPI Backend", "PostgreSQL"):
            self.assertIn(value, ARCHITECTURE)

    def test_initial_api_contract_exists(self):
        self.assertIn("/api/v1", API_CONTRACT)
        self.assertIn("Authorization", API_CONTRACT)

    def test_stage_plan_requires_review_and_no_real_data(self):
        self.assertIn("team review", STAGE_PLAN)
        self.assertIn("real emergency", STAGE_PLAN.lower())


if __name__ == "__main__":
    unittest.main()
