#property strict
#property version   "1.00"
#property description "Pushes MT5 bid/ask quotes to the EliteFund market-data receiver. Does not place trades."

input string AppEndpoint = "https://YOUR-DEPLOYMENT/api/market-data/mt5";
input string FeedSecret = "";
input string SymbolsCsv = "EURUSD,GBPUSD,USDJPY,USDCHF,AUDUSD,USDCAD,NZDUSD,XAUUSD";
input int RequestTimeoutMs = 5000;

string symbols[];

int OnInit()
{
   if(StringLen(FeedSecret) < 32)
   {
      Print("Set FeedSecret to the MT5_FEED_SECRET configured for the app.");
      return INIT_PARAMETERS_INCORRECT;
   }

   StringSplit(SymbolsCsv, ',', symbols);
   for(int i = 0; i < ArraySize(symbols); i++)
   {
      StringTrimLeft(symbols[i]);
      StringTrimRight(symbols[i]);
      if(StringLen(symbols[i]) > 0)
         SymbolSelect(symbols[i], true);
   }

   EventSetTimer(1);
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   if(StringFind(AppEndpoint, "https://") != 0)
   {
      Print("AppEndpoint must use HTTPS.");
      return;
   }

   string ticksJson = "";
   int included = 0;
   for(int i = 0; i < ArraySize(symbols); i++)
   {
      string symbol = symbols[i];
      StringTrimLeft(symbol);
      StringTrimRight(symbol);
      if(StringLen(symbol) == 0)
         continue;

      MqlTick tick;
      if(!SymbolInfoTick(symbol, tick) || tick.bid <= 0 || tick.ask < tick.bid)
         continue;

      long tickTime = tick.time_msc > 0 ? tick.time_msc : (long)tick.time * 1000;
      int digits = (int)SymbolInfoInteger(symbol, SYMBOL_DIGITS);
      string item = StringFormat("%s{\"symbol\":\"%s\",\"bid\":%s,\"ask\":%s,\"time\":%I64d}",
                                 included > 0 ? "," : "",
                                 symbol,
                                 DoubleToString(tick.bid, digits),
                                 DoubleToString(tick.ask, digits),
                                 tickTime);
      ticksJson += item;
      included++;
      if(included >= 64)
         break;
   }

   if(included == 0)
      return;

   string json = "{\"ticks\":[" + ticksJson + "]}";
   char requestData[];
   int copied = StringToCharArray(json, requestData, 0, WHOLE_ARRAY, CP_UTF8);
   if(copied <= 1)
      return;
   ArrayResize(requestData, copied - 1);

   char responseData[];
   string responseHeaders;
   string headers = "Content-Type: application/json\r\nAuthorization: Bearer " + FeedSecret + "\r\n";
   ResetLastError();
   int responseCode = WebRequest("POST", AppEndpoint, headers, RequestTimeoutMs,
                                 requestData, responseData, responseHeaders);
   if(responseCode < 200 || responseCode >= 300)
      PrintFormat("MT5 quote push failed. HTTP=%d, error=%d", responseCode, GetLastError());
}
