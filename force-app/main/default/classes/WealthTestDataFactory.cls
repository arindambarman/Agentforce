@IsTest
public class WealthTestDataFactory {
    static Integer advisorCount = 0;

    public static User createAdvisor() {
        Profile standardUser = [SELECT Id FROM Profile WHERE Name = 'Standard User' LIMIT 1];
        advisorCount++;
        String unique = String.valueOf(System.currentTimeMillis()) + advisorCount;
        User advisor = new User(
            Alias = 'advsr',
            Email = 'advisor' + unique + '@example.com',
            EmailEncodingKey = 'UTF-8',
            LastName = 'Advisor',
            LanguageLocaleKey = 'en_US',
            LocaleSidKey = 'en_US',
            ProfileId = standardUser.Id,
            TimeZoneSidKey = 'America/Los_Angeles',
            UserName = 'advisor' + unique + '@example.com.wealthtest'
        );
        insert advisor;

        PermissionSet advisorAccess = [SELECT Id FROM PermissionSet WHERE Name = 'Wealth_Advisor_Access'];
        insert new PermissionSetAssignment(AssigneeId = advisor.Id, PermissionSetId = advisorAccess.Id);
        return advisor;
    }

    public static Account createHousehold(String name) {
        Account household = new Account(
            Name = name,
            Risk_Profile__c = 'Growth',
            Client_Goals__c = 'Retire at 62; fund college from 2031.'
        );
        insert household;
        return household;
    }

    public static List<Holding__c> createHoldings(Id householdId) {
        List<Holding__c> holdings = new List<Holding__c>{
            newHolding(householdId, 'NVDA', 'NVIDIA Corp', 8.2, -11.2, 'Technology', 'Equity'),
            newHolding(householdId, 'MSFT', 'Microsoft Corp', 6.1, 1.4, 'Technology', 'Equity'),
            newHolding(householdId, 'XLE', 'Energy Select Sector SPDR', 4.4, 6.4, 'Energy', 'Equity'),
            newHolding(householdId, 'AGG', 'iShares Core US Aggregate Bond', 18.0, -0.3, 'Fixed Income', 'Fixed Income')
        };
        insert holdings;
        return holdings;
    }

    public static Holding__c newHolding(
        Id householdId,
        String ticker,
        String securityName,
        Decimal weight,
        Decimal change30d,
        String sector,
        String assetClass
    ) {
        return new Holding__c(
            Household__c = householdId,
            Ticker__c = ticker,
            Security_Name__c = securityName,
            Weight__c = weight,
            Change_30d__c = change30d,
            Sector__c = sector,
            Asset_Class__c = assetClass
        );
    }
}
