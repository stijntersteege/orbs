Feature: Browsing the web
  Orbs can go online: read a web page, or take a screenshot of it that shows up in the chat.
  Like every fetch Orbs does, pages on private networks stay out of reach.

  Background:
    Given an orb named "Pip"
    And the demo model is connected

  Scenario: An orb takes a screenshot that I can see in the chat
    Given "Pip" may use "screenshot_page" without asking
    When I say '/tool screenshot_page {"url":"example.com"}' to "Pip"
    Then the browser opened "https://example.com/"
    And the reply shows a screenshot I can open
    And the last saved reply keeps the screenshot

  Scenario: Someone else cannot open my screenshots
    Given "Pip" may use "screenshot_page" without asking
    When I say '/tool screenshot_page {"url":"https://example.com"}' to "Pip"
    Then another account cannot open the screenshot

  Scenario: Reading a page on the local network is refused
    Given "Pip" may use "fetch_page" without asking
    When I say '/tool fetch_page {"url":"http://127.0.0.1:9/admin"}' to "Pip"
    Then the reply used the tool "fetch_page" with a result mentioning "private networks"
