Feature: Updates
  Orbs tells the people who can install updates when a new version is out, and how to get it.

  Scenario: A newer version is out
    Given Orbs version "99.0.0" has been released
    When I look for updates
    Then I see that version "99.0.0" is available
    And I can open its release page

  Scenario: Already on the latest version
    Given the running version is the latest release
    When I look for updates
    Then I see that Orbs is up to date

  Scenario: Only admins see updates
    Given Orbs version "99.0.0" has been released
    And I am signed in as "sam@orbs.test", who is not an admin
    When I look for updates
    Then I am not allowed to

  Scenario: A server that never looks for updates
    Given a server with update checks turned off
    And Orbs version "99.0.0" has been released
    When I look for updates
    Then I see that update checks are off
    And Orbs did not ask for the latest release
