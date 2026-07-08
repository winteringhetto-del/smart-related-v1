window.SmartRelated = window.SmartRelated || {};

(function(SR){

"use strict";

/*==================================================
 SMART RELATED ENGINE v1
==================================================*/

SR.engine = {};

SR.engine.VERSION = "1.0.0";

/*==================================================
 CONFIG
==================================================*/

SR.engine.config={

    maxResults:12,

    weights:{

        genre:3,

        director:2,

        country:1,

        year:0

    }

};

/*==================================================
 DATABASE
==================================================*/

SR.engine.db={

    posts:[],

    index:null

};

/*==================================================
 TAG LISTS
==================================================*/

SR.engine.tags={};

SR.engine.tags.genres=new Set([

"Action",
"Adventure",
"Biography",
"Comedy",
"Comics",
"Crime",
"Cyberpunk",
"Detective",
"Documentary",
"Drama",
"Fantasy",
"History",
"Horror",
"Martial Arts",
"Music",
"Musical",
"Mystery",
"Neo-Noir",
"Noir",
"Romance",
"Sci-Fi",
"Sport",
"Superhero",
"Thriller",
"War",
"Western"

]);

SR.engine.tags.countries=new Set([

"USA",
"Ukraine",
"United Kingdom",
"Germany",
"Norway",
"Denmark",
"Japan",
"China",
"Australia",
"Sweden",
"Poland",
"Canada",
"Vietnam",
"Thailand",
"Taiwan",
"Ireland",
"Switzerland",
"Belgium",
"Bolivia",
"Brazil",
"Spain",
"Mexico",
"Chile",
"Croatia",
"Hungary",
"Iceland",
"Italy",
"Israel",
"Finland",
"France",
"Indonesia",
"Iran",
"India",
"Lithuania",
"Luxembourg",
"Malta",
"Montenegro",
"Netherlands",
"Romania",
"Serbia"

]);

/*==================================================
 HELPERS
==================================================*/

SR.engine.normalize=function(value){

    if(!value) return "";

    return value

        .trim()

        .replace(/\s+/g," ");

};

SR.engine.isYear=function(tag){

    return /^[0-9]{4}$/.test(tag);

};

SR.engine.isGenre=function(tag){

    return SR.engine.tags.genres.has(tag);

};

SR.engine.isCountry=function(tag){

    return SR.engine.tags.countries.has(tag);

};

SR.engine.getTagType=function(tag){

    tag=SR.engine.normalize(tag);

    if(SR.engine.isGenre(tag))
        return "genre";

    if(SR.engine.isCountry(tag))
        return "country";

    if(SR.engine.isYear(tag))
        return "year";

    return "director";

};

/*==================================================
 LABEL PARSER
==================================================*/

SR.engine.parseLabels=function(labels){

    const data={

        genres:[],

        directors:[],

        countries:[],

        years:[]

    };

    if(!labels)
        return data;

    labels.forEach(function(tag){

        tag=SR.engine.normalize(tag);

        switch(

            SR.engine.getTagType(tag)

        ){

            case "genre":

                data.genres.push(tag);

                break;

            case "director":

                data.directors.push(tag);

                break;

            case "country":

                data.countries.push(tag);

                break;

            case "year":

                data.years.push(tag);

                break;

        }

    });

    return data;

};
/*==================================================
 INDEX BUILDER
==================================================*/

SR.engine.buildIndex=function(posts){

    SR.engine.db.posts=posts||[];

    SR.engine.db.index=[];

    SR.engine.db.posts.forEach(function(post){

        const parsed=

            SR.engine.parseLabels(

                post.labels||[]

            );

        SR.engine.db.index.push({

            post:post,

            genres:new Set(parsed.genres),

            directors:new Set(parsed.directors),

            countries:new Set(parsed.countries),

            years:new Set(parsed.years)

        });

    });

    return SR.engine.db.index;

};

/*==================================================
 CACHE
==================================================*/

SR.engine.ready=function(){

    return Array.isArray(

        SR.engine.db.index

    ) &&

    SR.engine.db.index.length>0;

};

SR.engine.ensureIndex=async function(){

    if(

        SR.engine.ready()

    ){

        return SR.engine.db.index;

    }

    const posts=

        await SR.loadFeed();

    return SR.engine.buildIndex(

        posts

    );

};

/*==================================================
 FIND INDEX ENTRY
==================================================*/

SR.engine.findEntry=function(url){

    if(

        !SR.engine.ready()

    ){

        return null;

    }

    for(

        let i=0;

        i<SR.engine.db.index.length;

        i++

    ){

        if(

            SR.engine.db.index[i]

            .post.url===url

        ){

            return SR.engine.db.index[i];

        }

    }

    return null;

};

/*==================================================
 SET INTERSECTION
==================================================*/

SR.engine.countMatches=function(

    setA,

    setB

){

    let count=0;

    setA.forEach(function(value){

        if(

            setB.has(value)

        ){

            count++;

        }

    });

    return count;

};
/*==================================================
 SCORE ENGINE
==================================================*/

SR.engine.calculateScore=function(

    current,

    candidate

){

  if(

    current.post.url===

    candidate.post.url

){

    return {

        score:-1,

        genres:0,

        directors:0,

        countries:0,

        years:0

    };

}

let score=0;

    const genreMatches=

        SR.engine.countMatches(

            current.genres,

            candidate.genres

        );

    const directorMatches=

        SR.engine.countMatches(

            current.directors,

            candidate.directors

        );

    const countryMatches=

        SR.engine.countMatches(

            current.countries,

            candidate.countries

        );

    const yearMatches=

        SR.engine.countMatches(

            current.years,

            candidate.years

        );

    score+=

        genreMatches*

        SR.engine.config.weights.genre;

    score+=

        directorMatches*

        SR.engine.config.weights.director;

    score+=

        countryMatches*

        SR.engine.config.weights.country;

    return{

        score:score,

        genres:genreMatches,

        directors:directorMatches,

        countries:countryMatches,

        years:yearMatches

    };

};

/*==================================================
 RANK POSTS
==================================================*/

SR.engine.rank=function(entry){

    const results=[];

    SR.engine.db.index.forEach(function(item){

        const info=

            SR.engine.calculateScore(

                entry,

                item

            );

        if(

            info.score>0

        ){

            results.push({

                post:item.post,

                score:info.score,

                genres:info.genres,

                directors:info.directors,

                countries:info.countries,

                years:info.years

            });

        }

    });

    results.sort(function(a,b){

        if(

            b.score!==a.score

        ){

            return b.score-a.score;

        }

        if(

            b.genres!==a.genres

        ){

            return b.genres-a.genres;

        }

        if(

            b.directors!==

            a.directors

        ){

            return(

                b.directors-

                a.directors

            );

        }

        if(

            b.countries!==

            a.countries

        ){

            return(

                b.countries-

                a.countries

            );

        }

        return 0;

    });

    return results;

};
/*==================================================
 RELATED FINDER
==================================================*/

SR.engine.findRelated=function(currentUrl){

    const current=

        SR.engine.findEntry(

            currentUrl

        );

    if(!current){

        return [];

    }

    let results=

        SR.engine.rank(

            current

        );

    /*----------------------------------
      YEAR FALLBACK
    ----------------------------------*/

    if(

        results.length<

        SR.engine.config.maxResults

    ){

        const used=

            new Set(

                results.map(function(item){

                    return item.post.url;

                })

            );

        used.add(current.post.url);

        SR.engine.db.index.forEach(function(item){

            if(

                used.has(

                    item.post.url

                )

            ){

                return;

            }

            const yearMatches=

                SR.engine.countMatches(

                    current.years,

                    item.years

                );

            if(

                yearMatches>0

            ){

                results.push({

                    post:item.post,

                    score:0,

                    genres:0,

                    directors:0,

                    countries:0,

                    years:yearMatches

                });

            }

        });

    }

    return results.slice(

        0,

        SR.engine.config.maxResults

    );

};

/*==================================================
 SIMPLE API
==================================================*/

SR.engine.get=function(url){

    return SR.engine.findRelated(

        url

    );

};

/*==================================================
 CURRENT PAGE
==================================================*/

SR.engine.getCurrentUrl=function(){

    return window.location.href

        .split("#")[0]

        .split("?")[0];

};

SR.engine.findCurrent=function(){

    return SR.engine.get(

        SR.engine.getCurrentUrl()

    );

};
/*==================================================
 DEBUG
==================================================*/

SR.engine.debug=function(url){

    if(!SR.engine.ready()){

        console.warn(

            "Engine is not initialized."

        );

        return [];

    }

    const results=

        SR.engine.get(url);

    console.group(

        "Smart Related"

    );

    console.log(

        "Current:",

        url

    );

    console.table(

        results.map(function(item){

            return{

                score:item.score,

                genres:item.genres,

                directors:item.directors,

                countries:item.countries,

                years:item.years,

                title:item.post.title

            };

        })

    );

    console.groupEnd();

    return results;

};

/*==================================================
 PERFORMANCE
==================================================*/

SR.engine.benchmark=function(url){

    const start=

        performance.now();

    const results=

        SR.engine.get(url);

    const end=

        performance.now();

    console.log(

        "Search:",

        (end-start).toFixed(2),

        "ms"

    );

    return results;

};

/*==================================================
 RESULT PREPARATION
==================================================*/

SR.engine.prepare=function(results){

    return results.map(function(item){

        return{

            title:item.post.title,

            url:item.post.url,

            image:item.post.thumbnail,

            labels:item.post.labels,

            score:item.score

        };

    });

};
/*==================================================
 TAG INDEX
==================================================*/

SR.engine.tagIndex = new Map();

SR.engine.buildTagIndex = function(){

    SR.engine.tagIndex.clear();

    SR.engine.db.index.forEach(function(item){

        const parsed = item;

        [

            ...parsed.genres,

            ...parsed.directors,

            ...parsed.countries,

            ...parsed.years

        ].forEach(function(tag){

            if(!SR.engine.tagIndex.has(tag)){

                SR.engine.tagIndex.set(

                    tag,

                    []

                );

            }

            SR.engine.tagIndex

                .get(tag)

                .push(item);

        });

    });

};

/*==================================================
 FAST FIND
==================================================*/

SR.engine.fastFind = function(currentUrl){

    const current =

        SR.engine.findEntry(

            currentUrl

        );

    if(!current){

        return [];

    }

    const candidates =

        new Set();

    [

        ...current.genres,

        ...current.directors,

        ...current.countries,

        ...current.years

    ].forEach(function(tag){

        const list =

            SR.engine.tagIndex.get(tag);

        if(!list)

            return;

        list.forEach(function(post){

            candidates.add(post);

        });

    });

    const results = [];

    candidates.forEach(function(item){

        const info =

            SR.engine.calculateScore(

                current,

                item

            );

        if(info.score>0){

            results.push({

                post:item.post,

                score:info.score,

                genres:info.genres,

                directors:info.directors,

                countries:info.countries,

                years:info.years

            });

        }

    });

    results.sort(function(a,b){

    if(b.score!==a.score){

        return b.score-a.score;

    }

    if(b.genres!==a.genres){

        return b.genres-a.genres;

    }

    if(b.directors!==a.directors){

        return b.directors-a.directors;

    }

    if(b.countries!==a.countries){

        return b.countries-a.countries;

    }

    return 0;

});

    return results.slice(

        0,

        SR.engine.config.maxResults

    );

};

/*==================================================
 INIT
==================================================*/

SR.engine.init = async function(){

    const posts =

        await SR.loadFeed();

    SR.engine.buildIndex(

        posts

    );

    SR.engine.buildTagIndex();

    console.log(

        "Smart Related Engine ready.",

        posts.length,

        "posts indexed."

    );

};

/*==================================================
 PUBLIC
==================================================*/

SR.testEngine = async function(){

    await SR.engine.init();

    console.table(

        SR.engine.fastFind(

            location.href

        ).map(function(item){

            return{

                score:item.score,

                title:item.post.title,

                labels:item.post.labels.join(", ")

            };

        })

    );

};

console.log(
    "Smart Related Engine v1 loaded."
);


document.addEventListener("DOMContentLoaded", async function(){

    try {

        await SmartRelated.engine.init();

        var results = SmartRelated.engine.fastFind(
            location.href
        );

        var box = document.querySelector(".related-ready");

        if(box && results.length){

            box.innerHTML = "";

            results.slice(0,6).forEach(function(item){

                var div = document.createElement("div");

                div.className = "smart-related-test";

                div.innerHTML =
                    "<a href='" + item.post.url + "'>" +
                    item.post.title +
                    "</a>";

                box.appendChild(div);

            });

        }

        console.log(
            "Smart Related rendered:",
            results.length
        );

    } catch(e){

        console.error(
            "Smart Related error:",
            e
        );

    }

});


})(window.SmartRelated);