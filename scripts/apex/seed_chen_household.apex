// Illustrative data only: fictional Chen household and holdings.
Account chen = new Account(
    Name = 'Chen Household',
    Risk_Profile__c = 'Growth',
    Client_Goals__c = 'Retire at 62; fund two college educations from 2031; keep at least 20% in income assets.'
);
insert chen;

List<Holding__c> holdings = new List<Holding__c>{
    new Holding__c(Household__c = chen.Id, Ticker__c = 'NVDA', Security_Name__c = 'NVIDIA Corp', Weight__c = 8.2, Change_30d__c = -11.2, Sector__c = 'Technology', Asset_Class__c = 'Equity'),
    new Holding__c(Household__c = chen.Id, Ticker__c = 'MSFT', Security_Name__c = 'Microsoft Corp', Weight__c = 6.1, Change_30d__c = 1.4, Sector__c = 'Technology', Asset_Class__c = 'Equity'),
    new Holding__c(Household__c = chen.Id, Ticker__c = 'XLE', Security_Name__c = 'Energy Select Sector SPDR', Weight__c = 4.4, Change_30d__c = 6.4, Sector__c = 'Energy', Asset_Class__c = 'Equity'),
    new Holding__c(Household__c = chen.Id, Ticker__c = 'AAPL', Security_Name__c = 'Apple Inc', Weight__c = 5.3, Change_30d__c = -2.1, Sector__c = 'Technology', Asset_Class__c = 'Equity'),
    new Holding__c(Household__c = chen.Id, Ticker__c = 'JPM', Security_Name__c = 'JPMorgan Chase', Weight__c = 3.7, Change_30d__c = 0.8, Sector__c = 'Financials', Asset_Class__c = 'Equity'),
    new Holding__c(Household__c = chen.Id, Ticker__c = 'AGG', Security_Name__c = 'iShares Core US Aggregate Bond', Weight__c = 18.0, Change_30d__c = -0.3, Sector__c = 'Fixed Income', Asset_Class__c = 'Fixed Income')
};
insert holdings;
