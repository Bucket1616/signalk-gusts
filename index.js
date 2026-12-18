/*
 * Copyright 2022 Ilker Temir <ilker@ilkertemir.com>
 * 
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

module.exports = function(app) {
  var plugin = {};

  plugin.id = "gusts";
  plugin.name = "Wind Gusts";
  plugin.description = "Calculates and publishes wind gusts";
  var unsubscribes = [];
  var windSpeed = [];

  plugin.start = function(options) {
    const inputPath = options.inputPath || 'environment.wind.speedTrue';

    function processDelta(data) {
      let dict = data.updates[0].values[0];
      let path = dict.path;
      let value = dict.value;
      
      if (path === inputPath) {
        let now = new Date();
        windSpeed.push({
          date: now,
          speed: value
        });
        // Keep twenty four hours of data
        windSpeed = windSpeed.filter(item => (now - item.date) <= 24*60*60*1000);
      } else {
        // Not the path we are listening to
      }
    }
  
    function publishGusts() {
      let now = new Date();
      let values = [];

      // 1 Minute
      if (options.enable1m) {
        let oneMinute = windSpeed.filter(item => (now - item.date) <= 60*1000);
        let arr = Array.from(Object.values(oneMinute), item => item.speed);
        if (arr.length > 0) {
          values.push({ path: 'environment.wind.oneMinute.gustTrue', value: Math.max(...arr) });
        }
      } else {
        values.push({ path: 'environment.wind.oneMinute.gustTrue', value: null});
      }

      // 5 Minutes
      if (options.enable5m) {
        let fiveMinutes = windSpeed.filter(item => (now - item.date) <= 5*60*1000);
        let arr = Array.from(Object.values(fiveMinutes), item => item.speed);
        if (arr.length > 0) {
          values.push({ path: 'environment.wind.fiveMinutes.gustTrue', value: Math.max(...arr) });
        }
      } else {
        values.push({ path: 'environment.wind.fiveMinutes.gustTrue', value: null});
      }

      // 1 Hour
      if (options.enable1h) {
        let onehour = windSpeed.filter(item => (now - item.date) <= 60*60*1000);
        let arr = Array.from(Object.values(onehour), item => item.speed);
        if (arr.length > 0) {
          values.push({ path: 'environment.wind.oneHour.gustTrue', value: Math.max(...arr) });
        }
      } else {
        values.push({ path: 'environment.wind.oneHour.gustTrue', value: null});
      }


      // 24 Hours
      if (options.enable24h) {
        let arr = Array.from(Object.values(windSpeed), item => item.speed);
        if (arr.length > 0) {
          values.push({ path: 'environment.wind.twentyFourHour.gustTrue', value: Math.max(...arr) });
        }
      } else {
        values.push({ path: 'environment.wind.twentyFourHour.gustTrue', value: null});
      }  

      if (values.length === 0) return;

      app.debug(`Publishing gusts: ${JSON.stringify(values)}`);
      app.handleMessage('gusts', { updates: [{ values: values }] });
    }

    app.setPluginStatus(`Publishing wind gusts from ${inputPath}`);
    
    let subscription = {
      context: 'vessels.self',
      subscribe: [{ path: inputPath, period: 100 }]
    };

    app.subscriptionmanager.subscribe(subscription, unsubscribes, function() {
      app.error('Subscription error');
    }, data => processDelta(data));
 
    setInterval(function() { publishGusts(); }, 2000);
  }

  plugin.stop = function() {
    unsubscribes.forEach(f => f());
    unsubscribes = [];
  };

  plugin.schema = {
    type: 'object',
    title: 'Wind Gusts Configuration',
    properties: {
      inputPath: {
        type: 'string',
        title: 'Input Path (Wind Speed)',
        default: 'environment.wind.speedTrue'
      },
      enable1m: { type: 'boolean', title: 'Enable 1 Minute Gust', default: true },
      enable5m: { type: 'boolean', title: 'Enable 5 Minute Gust', default: true },
      enable1h: { type: 'boolean', title: 'Enable 1 Hour Gust', default: true },
      enable24h: { type: 'boolean', title: 'Enable 24 Hour Gust', default: true }
    }
  }

  return plugin;
}
