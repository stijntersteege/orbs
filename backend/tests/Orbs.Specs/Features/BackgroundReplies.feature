Feature: Background replies
  An orb finishes its reply even when nobody is watching: closing the page or opening another chat
  only stops listening. Coming back shows the reply as it is being written, or the saved reply once it is done.

  Background:
    Given an orb named "Pip"
    And a model that waits before it finishes is connected

  Scenario: A reply keeps going after I leave the chat
    When I say "Plan my week" to "Pip" and leave right away
    Then the chat says the orb is still replying
    When the model finishes
    Then the chat ends with the reply "Thinking done."
    And the chat no longer says the orb is replying

  Scenario: The chat list shows which chat is still being answered
    When I say "Plan my week" to "Pip" and leave right away
    Then my chats list that chat as replying
    When the model finishes
    Then my chats no longer list it as replying

  Scenario: Coming back to a chat while the orb is still answering
    When I say "Plan my week" to "Pip" and leave right away
    And I come back and follow the reply while the model finishes
    Then I see the reply from its start: "Thinking done."

  Scenario: Stopping a reply that runs in the background
    When I say "Plan my week" to "Pip" and leave right away
    And I stop the reply
    Then the chat no longer says the orb is replying
    And the conversation has 1 message
